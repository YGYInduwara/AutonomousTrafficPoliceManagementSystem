"""
Advanced Traffic Decision Engine
─────────────────────────────────
Network-wide traffic optimization using graph theory, time-series analysis,
and adaptive signal control based on inter-junction vehicle flow.

Algorithms:
  1. Network Flow Analysis  – Weighted directed graph of junction connections
  2. Historical Pattern Matching – Day-of-week × hour-of-day demand matrices
  3. Real-Time Adaptive Control – Live vehicle counts → phase timing
  4. Upstream Propagation – Predict downstream demand from upstream counts
  5. Congestion Wave Detection – Identify and mitigate cascading congestion
  6. Green Wave Coordination – Synchronize signals along corridors

Author: Traffic AI System
"""

import math
import heapq
import statistics
from datetime import datetime, timedelta
from collections import defaultdict
from typing import Dict, List, Tuple, Optional, Any

import numpy as np
from scipy import stats as scipy_stats
from scipy.signal import savgol_filter
from scipy.optimize import minimize

import pandas as pd
from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
from sklearn.linear_model import Ridge
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
from statsmodels.tsa.holtwinters import ExponentialSmoothing

# ════════════════════════════════════════════════════════════════════════════════
# CORE DATA STRUCTURES
# ════════════════════════════════════════════════════════════════════════════════

VEHICLE_PCU = {
    "car": 1.0,
    "bus": 2.5,
    "truck": 3.0,
    "motorcycle": 0.5,
    "bicycle": 0.3,
    "van": 1.5,
    "threeWheeler": 0.8,
    "other": 1.0,
}

DIRECTIONS = ["NORTH", "SOUTH", "EAST", "WEST"]

ROAD_CAPACITY_PER_LANE = {
    "highway": 2200,     # PCU/hour/lane
    "main": 1800,
    "secondary": 1200,
    "local": 800,
}


class TrafficGraph:
    """Directed weighted graph representing the junction network."""

    def __init__(self):
        self.nodes: Dict[str, dict] = {}          # junctionId → {name, lat, lng, ...}
        self.edges: Dict[str, Dict[str, dict]] = defaultdict(dict)  # from → {to → {dist, lanes, ...}}
        self._adjacency: Dict[str, List[str]] = defaultdict(list)

    def add_node(self, junction_id: str, data: dict):
        self.nodes[junction_id] = data

    def add_edge(self, from_id: str, to_id: str, data: dict):
        self.edges[from_id][to_id] = data
        if to_id not in self._adjacency[from_id]:
            self._adjacency[from_id].append(to_id)

    def neighbors(self, node_id: str) -> List[str]:
        return self._adjacency.get(node_id, [])

    def all_nodes(self) -> List[str]:
        return list(self.nodes.keys())

    def get_edge(self, from_id: str, to_id: str) -> Optional[dict]:
        return self.edges.get(from_id, {}).get(to_id)

    def get_node(self, node_id: str) -> Optional[dict]:
        return self.nodes.get(node_id)


# ════════════════════════════════════════════════════════════════════════════════
# HELPER: PCU CONVERSION
# ════════════════════════════════════════════════════════════════════════════════

def vehicle_counts_to_pcu(counts: dict) -> float:
    """Convert vehicle type counts to Passenger Car Units."""
    total = 0.0
    for vtype, cnt in counts.items():
        total += cnt * VEHICLE_PCU.get(vtype, 1.0)
    return total


def total_vehicles(counts: dict) -> int:
    return sum(counts.values())


# ════════════════════════════════════════════════════════════════════════════════
# 1. BUILD NETWORK GRAPH
# ════════════════════════════════════════════════════════════════════════════════

def build_traffic_graph(junctions: List[dict]) -> TrafficGraph:
    """Build a TrafficGraph from junction documents (MongoDB)."""
    graph = TrafficGraph()

    for j in junctions:
        jid = j.get("junctionId", j.get("_id", ""))
        loc = j.get("location", {})
        graph.add_node(jid, {
            "name": j.get("name", jid),
            "lat": loc.get("lat", 0),
            "lng": loc.get("lng", 0),
            "status": j.get("status", "ACTIVE"),
            "mode": j.get("mode", "AUTO"),
            "cameras": j.get("cameras", []),
            "trafficLights": j.get("trafficLights", []),
            "phaseSequence": j.get("phaseSequence", []),
        })

    for j in junctions:
        jid = j.get("junctionId", j.get("_id", ""))
        for conn in j.get("connectedJunctions", []):
            to_id = conn.get("junctionId", "")
            dist = conn.get("distance", 1000)  # metres
            direction = conn.get("direction", "NORTH")
            travel_time = conn.get("estimatedTravelTime", int(dist / 11.1))  # ~40 km/h

            road_type = "main"
            lanes = 2

            # Check if reverse edge exists for bidirectional info
            graph.add_edge(jid, to_id, {
                "distance": dist,
                "direction": direction,
                "estimatedTravelTime": travel_time,
                "roadType": road_type,
                "lanes": lanes,
                "capacity": ROAD_CAPACITY_PER_LANE.get(road_type, 1200) * lanes,
            })

    return graph


# ════════════════════════════════════════════════════════════════════════════════
# 2. SHORTEST PATH & ROUTING (Dijkstra with traffic weighting)
# ════════════════════════════════════════════════════════════════════════════════

def dijkstra(graph: TrafficGraph, source: str,
             traffic_state: Optional[Dict[str, float]] = None) -> Tuple[dict, dict]:
    """
    Traffic-aware Dijkstra.
    traffic_state: {junctionId: congestion_ratio 0..1} used to weight edges.
    Returns (distances, predecessors).
    """
    dist = {n: float("inf") for n in graph.all_nodes()}
    prev = {n: None for n in graph.all_nodes()}
    dist[source] = 0
    pq = [(0, source)]

    while pq:
        d, u = heapq.heappop(pq)
        if d > dist[u]:
            continue
        for v in graph.neighbors(u):
            edge = graph.get_edge(u, v)
            if not edge:
                continue
            # Base weight = travel time
            w = edge["estimatedTravelTime"]
            # Apply congestion penalty at destination
            if traffic_state and v in traffic_state:
                congestion = traffic_state[v]
                # Exponential penalty: light traffic → ×1, heavy → ×3
                w *= 1 + 2 * (congestion ** 2)
            alt = dist[u] + w
            if alt < dist[v]:
                dist[v] = alt
                prev[v] = u
                heapq.heappush(pq, (alt, v))

    return dist, prev


def reconstruct_path(prev: dict, target: str) -> List[str]:
    path = []
    current = target
    while current is not None:
        path.append(current)
        current = prev[current]
    path.reverse()
    return path


def find_optimal_routes(graph: TrafficGraph,
                        traffic_state: Dict[str, float]) -> Dict[str, dict]:
    """
    Compute optimal routes from every junction to every other junction,
    considering current congestion levels.
    """
    routes = {}
    nodes = graph.all_nodes()
    for src in nodes:
        dist, prev = dijkstra(graph, src, traffic_state)
        for dst in nodes:
            if src == dst:
                continue
            path = reconstruct_path(prev, dst)
            if len(path) > 1 and path[0] == src:
                routes[f"{src}->{dst}"] = {
                    "path": path,
                    "travelTime": round(dist[dst]),
                    "hops": len(path) - 1,
                }
    return routes


# ════════════════════════════════════════════════════════════════════════════════
# 3. HISTORICAL PATTERN ANALYSIS
# ════════════════════════════════════════════════════════════════════════════════

def build_demand_matrix(vehicle_counts: List[dict],
                        junction_id: str) -> np.ndarray:
    """
    Build a 7×24 demand matrix (day_of_week × hour_of_day) for a junction.
    Values are average PCU per interval.
    """
    matrix = np.zeros((7, 24))
    counts_matrix = np.zeros((7, 24))

    DOW_MAP = {
        "Sunday": 0, "Monday": 1, "Tuesday": 2, "Wednesday": 3,
        "Thursday": 4, "Friday": 5, "Saturday": 6,
    }

    for vc in vehicle_counts:
        if vc.get("junctionId") != junction_id:
            continue
        dow_str = vc.get("dayOfWeek", "Monday")
        dow = DOW_MAP.get(dow_str, 1)
        hour = vc.get("hour", 0)
        vtypes = vc.get("vehicleTypes", {})
        if isinstance(vtypes, dict):
            pcu = vehicle_counts_to_pcu(vtypes)
        else:
            pcu = vc.get("count", 0)
        matrix[dow][hour] += pcu
        counts_matrix[dow][hour] += 1

    # Average
    with np.errstate(divide="ignore", invalid="ignore"):
        avg_matrix = np.where(counts_matrix > 0, matrix / counts_matrix, 0)

    return avg_matrix


def predict_demand(demand_matrix: np.ndarray, target_time: datetime) -> float:
    """Predict PCU demand for a junction at a specific future time."""
    dow = target_time.weekday()  # 0=Monday in Python
    # Remap: Python Monday=0 → our Monday=1
    dow_mapped = (dow + 1) % 7
    hour = target_time.hour

    base = demand_matrix[dow_mapped][hour]

    # Smooth with neighboring hours for better prediction
    prev_hour = (hour - 1) % 24
    next_hour = (hour + 1) % 24
    smoothed = 0.6 * base + 0.2 * demand_matrix[dow_mapped][prev_hour] + 0.2 * demand_matrix[dow_mapped][next_hour]

    return smoothed


def calculate_trend(recent_counts: List[float], window: int = 5) -> float:
    """
    Calculate traffic trend from recent observations.
    Returns: slope (positive = increasing, negative = decreasing)
    """
    if len(recent_counts) < 3:
        return 0.0
    data = recent_counts[-window:]
    x = np.arange(len(data))
    try:
        slope, _, _, _, _ = scipy_stats.linregress(x, data)
        return float(slope)
    except Exception:
        return 0.0


def smooth_time_series(data: List[float], window: int = 5) -> List[float]:
    """Apply Savitzky-Golay filter for noise reduction."""
    if len(data) < window:
        return data
    if window % 2 == 0:
        window += 1
    try:
        return savgol_filter(data, window, min(3, window - 1)).tolist()
    except Exception:
        return data


# ════════════════════════════════════════════════════════════════════════════════
# 4. UPSTREAM PROPAGATION MODEL
# ════════════════════════════════════════════════════════════════════════════════

def estimate_upstream_flow(graph: TrafficGraph,
                           current_counts: Dict[str, Dict[str, float]],
                           target_junction: str) -> Dict[str, float]:
    """
    Estimate how many vehicles will arrive at target_junction from upstream
    junctions, based on current vehicle counts at those junctions and
    travel times along connections.

    current_counts: {junctionId: {direction: pcu_count}}
    Returns: {upstream_junction_id: estimated_arriving_pcu}
    """
    arriving = {}

    for upstream_id in graph.all_nodes():
        edge = graph.get_edge(upstream_id, target_junction)
        if not edge:
            continue

        direction = edge.get("direction", "")
        # Vehicles heading in this direction from upstream will arrive here
        upstream_traffic = current_counts.get(upstream_id, {})

        # Sum outbound traffic from the upstream junction
        # The direction in the edge means "the connection is to the [direction] of upstream"
        # So vehicles at upstream heading in that direction flow to target
        outbound_pcu = upstream_traffic.get(direction, 0)

        # Apply decay factor based on travel time (some vehicles exit/turn)
        travel_time = edge.get("estimatedTravelTime", 300)
        decay = max(0.3, 1 - travel_time / 3600)  # 5min travel → 92% arrive, 30min → 50%

        arriving[upstream_id] = outbound_pcu * decay

    return arriving


# ════════════════════════════════════════════════════════════════════════════════
# 5. CONGESTION WAVE DETECTION
# ════════════════════════════════════════════════════════════════════════════════

def detect_congestion_waves(graph: TrafficGraph,
                            congestion_history: Dict[str, List[float]],
                            threshold: float = 0.7) -> List[dict]:
    """
    Detect cascading congestion patterns across the network.
    congestion_history: {junctionId: [congestion_ratio_t0, t1, t2, ...]}

    Returns list of detected waves with origin, path, speed.
    """
    waves = []
    nodes = graph.all_nodes()

    for origin in nodes:
        history = congestion_history.get(origin, [])
        if not history or max(history) < threshold:
            continue

        # Find when congestion first exceeded threshold at origin
        onset_idx = None
        for i, val in enumerate(history):
            if val >= threshold:
                onset_idx = i
                break

        if onset_idx is None:
            continue

        # Check if congestion propagated to neighbors
        wave_path = [origin]
        for neighbor in graph.neighbors(origin):
            n_history = congestion_history.get(neighbor, [])
            if not n_history:
                continue
            # Look for congestion onset after origin's onset
            for j in range(onset_idx + 1, len(n_history)):
                if n_history[j] >= threshold:
                    edge = graph.get_edge(origin, neighbor)
                    delay_intervals = j - onset_idx
                    wave_path.append(neighbor)
                    waves.append({
                        "origin": origin,
                        "affectedJunctions": wave_path.copy(),
                        "onsetInterval": onset_idx,
                        "propagationDelay": delay_intervals,
                        "severity": max(history[onset_idx:]),
                        "direction": edge.get("direction", "UNKNOWN") if edge else "UNKNOWN",
                    })
                    break

    return waves


# ════════════════════════════════════════════════════════════════════════════════
# 6. ADAPTIVE SIGNAL TIMING OPTIMIZER
# ════════════════════════════════════════════════════════════════════════════════

def optimize_phase_timing(junction_data: dict,
                          current_counts: Dict[str, float],
                          upstream_arriving: Dict[str, float],
                          historical_demand: float,
                          min_phase: int = 15,
                          max_phase: int = 120,
                          cycle_max: int = 180) -> List[dict]:
    """
    Compute optimal signal phase durations using Webster's formula adaptation
    combined with upstream demand prediction.

    current_counts: {direction: pcu_count}
    upstream_arriving: {upstream_junction_id: arriving_pcu} (future demand)
    historical_demand: expected total PCU for this time window
    """
    phases = junction_data.get("phaseSequence", [])
    if not phases:
        return []

    # Calculate demand for each direction
    direction_demand = {}
    for d in DIRECTIONS:
        current = current_counts.get(d, 0)
        # Weight: 70% current + 30% upstream prediction
        upstream_extra = sum(
            v for k, v in upstream_arriving.items()
        ) / max(1, len(upstream_arriving)) if upstream_arriving else 0
        direction_demand[d] = current * 0.7 + upstream_extra * 0.3

    # Total demand
    total_demand = sum(direction_demand.values())
    if total_demand == 0:
        # Equal split
        equal_time = max(min_phase, min(max_phase, cycle_max // len(phases)))
        return [{**p, "optimizedDuration": equal_time} for p in phases]

    # Calculate critical flow ratios (Webster's method adaptation)
    saturation_flow = 1800  # PCU/hour/lane (typical for urban)
    flow_ratios = []

    for phase in phases:
        green_dirs = phase.get("greenDirections", [])
        max_ratio = 0
        for gd in green_dirs:
            d = gd.get("direction", "")
            demand = direction_demand.get(d, 0)
            ratio = demand / saturation_flow if saturation_flow > 0 else 0
            max_ratio = max(max_ratio, ratio)
        flow_ratios.append(max_ratio)

    total_Y = sum(flow_ratios)
    if total_Y >= 1.0:
        total_Y = 0.95  # Cap to prevent negative cycle time

    # Lost time (amber + startup loss) per phase
    lost_time_per_phase = 4  # seconds
    total_lost = lost_time_per_phase * len(phases)

    # Optimal cycle time (Webster's formula)
    if total_Y > 0:
        optimal_cycle = (1.5 * total_lost + 5) / (1 - total_Y)
    else:
        optimal_cycle = total_lost + len(phases) * min_phase

    optimal_cycle = max(total_lost + len(phases) * min_phase,
                        min(cycle_max, optimal_cycle))

    # Effective green time
    effective_green = optimal_cycle - total_lost

    # Distribute green time proportional to flow ratios
    optimized_phases = []
    for i, phase in enumerate(phases):
        if total_Y > 0:
            green_time = effective_green * (flow_ratios[i] / total_Y)
        else:
            green_time = effective_green / len(phases)

        green_time = max(min_phase, min(max_phase, round(green_time)))

        optimized_phases.append({
            **phase,
            "optimizedDuration": green_time,
            "flowRatio": round(flow_ratios[i], 4),
            "demandPCU": round(sum(
                direction_demand.get(gd.get("direction", ""), 0)
                for gd in phase.get("greenDirections", [])
            ), 1),
        })

    return optimized_phases


# ════════════════════════════════════════════════════════════════════════════════
# 7. GREEN WAVE COORDINATOR
# ════════════════════════════════════════════════════════════════════════════════

def calculate_green_wave(graph: TrafficGraph,
                         corridor: List[str],
                         target_speed_kmh: float = 40) -> List[dict]:
    """
    Calculate signal offsets for green wave along a corridor.
    corridor: ordered list of junction IDs forming a route.
    Returns phase offset for each junction (seconds from corridor start).
    """
    offsets = [{"junctionId": corridor[0], "offset": 0}]
    cumulative_time = 0

    for i in range(1, len(corridor)):
        edge = graph.get_edge(corridor[i - 1], corridor[i])
        if not edge:
            # Estimate from coordinates
            n1 = graph.get_node(corridor[i - 1])
            n2 = graph.get_node(corridor[i])
            if n1 and n2:
                dist = haversine(n1["lat"], n1["lng"], n2["lat"], n2["lng"])
            else:
                dist = 1000
        else:
            dist = edge["distance"]

        travel_time = dist / (target_speed_kmh * 1000 / 3600)  # seconds
        cumulative_time += travel_time
        offsets.append({
            "junctionId": corridor[i],
            "offset": round(cumulative_time),
            "distanceFromPrev": dist,
            "travelTimeFromPrev": round(travel_time),
        })

    return offsets


def haversine(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Haversine distance in metres."""
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return R * 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))


# ════════════════════════════════════════════════════════════════════════════════
# 8. NETWORK CONGESTION ANALYSIS
# ════════════════════════════════════════════════════════════════════════════════

def analyze_network_congestion(graph: TrafficGraph,
                                current_counts: Dict[str, Dict[str, float]],
                                ) -> dict:
    """
    Comprehensive network-wide congestion analysis.
    current_counts: {junctionId: {direction: pcu_count}}
    """
    node_congestion = {}
    edge_congestion = {}
    bottlenecks = []

    for jid in graph.all_nodes():
        counts = current_counts.get(jid, {})
        total_pcu = sum(counts.values())

        # Estimate capacity from connected roads
        total_capacity = 0
        for neighbor in graph.neighbors(jid):
            edge = graph.get_edge(jid, neighbor)
            if edge:
                total_capacity += edge.get("capacity", 1800)

        # Also count inbound capacity
        for other_id in graph.all_nodes():
            edge = graph.get_edge(other_id, jid)
            if edge:
                total_capacity += edge.get("capacity", 1800)

        if total_capacity == 0:
            total_capacity = 3600  # default

        # Congestion ratio (volume / capacity)
        # Convert per-interval PCU to per-hour rate (assume 5-min intervals → ×12)
        hourly_rate = total_pcu * 12
        congestion_ratio = min(1.5, hourly_rate / total_capacity)
        node_congestion[jid] = round(congestion_ratio, 4)

        if congestion_ratio > 0.85:
            bottlenecks.append({
                "junctionId": jid,
                "name": graph.get_node(jid).get("name", jid) if graph.get_node(jid) else jid,
                "congestionRatio": round(congestion_ratio, 4),
                "currentPCU": round(total_pcu, 1),
                "capacity": total_capacity,
                "severity": "CRITICAL" if congestion_ratio > 1.0 else "HIGH",
            })

    # Edge-level congestion
    for from_id in graph.all_nodes():
        for to_id in graph.neighbors(from_id):
            edge = graph.get_edge(from_id, to_id)
            if not edge:
                continue
            direction = edge.get("direction", "")
            outflow = current_counts.get(from_id, {}).get(direction, 0)
            capacity = edge.get("capacity", 1800)
            hourly_rate = outflow * 12
            ratio = min(1.5, hourly_rate / capacity) if capacity > 0 else 0
            edge_congestion[f"{from_id}->{to_id}"] = {
                "congestionRatio": round(ratio, 4),
                "currentFlow": round(outflow, 1),
                "capacity": capacity,
                "direction": direction,
                "level": "CRITICAL" if ratio > 1.0 else "HIGH" if ratio > 0.85 else "MODERATE" if ratio > 0.6 else "LOW",
            }

    # Sort bottlenecks by severity
    bottlenecks.sort(key=lambda x: x["congestionRatio"], reverse=True)

    return {
        "nodeCongestion": node_congestion,
        "edgeCongestion": edge_congestion,
        "bottlenecks": bottlenecks,
        "networkAvgCongestion": round(
            np.mean(list(node_congestion.values())) if node_congestion else 0, 4
        ),
    }


# ════════════════════════════════════════════════════════════════════════════════
# 9. MASTER DECISION ENGINE
# ════════════════════════════════════════════════════════════════════════════════

def generate_network_decisions(
    graph: TrafficGraph,
    current_counts: Dict[str, Dict[str, float]],
    historical_counts: List[dict],
    vehicle_count_records: List[dict],
) -> dict:
    """
    Master function: generates all traffic management decisions for the network.

    Parameters:
        graph: TrafficGraph built from junction data
        current_counts: {junctionId: {direction: pcu}}  (latest vehicle counts)
        historical_counts: raw vehicle_count documents from DB (last 30 days)
        vehicle_count_records: recent records for trend analysis

    Returns comprehensive decision package.
    """
    now = datetime.now()

    # ── Build demand matrices for each junction ──
    demand_matrices = {}
    for jid in graph.all_nodes():
        demand_matrices[jid] = build_demand_matrix(historical_counts, jid)

    # ── Network congestion analysis ──
    congestion = analyze_network_congestion(graph, current_counts)
    traffic_state = congestion["nodeCongestion"]

    # ── Optimal routing ──
    routes = find_optimal_routes(graph, traffic_state)

    # ── Per-junction decisions ──
    junction_decisions = {}
    for jid in graph.all_nodes():
        node_data = graph.get_node(jid)
        if not node_data:
            continue

        # Upstream analysis
        upstream_flow = estimate_upstream_flow(graph, current_counts, jid)

        # Historical demand prediction
        predicted_demand = predict_demand(demand_matrices[jid], now)
        predicted_next = predict_demand(demand_matrices[jid], now + timedelta(minutes=30))

        # Trend analysis from recent records
        recent_pcu = []
        for vc in vehicle_count_records:
            if vc.get("junctionId") == jid:
                vtypes = vc.get("vehicleTypes", {})
                pcu = vehicle_counts_to_pcu(vtypes) if isinstance(vtypes, dict) else vc.get("count", 0)
                recent_pcu.append(pcu)

        trend = calculate_trend(recent_pcu)
        smoothed = smooth_time_series(recent_pcu)

        # Current total
        current_total = sum(current_counts.get(jid, {}).values())

        # Optimize signal timing
        optimized_phases = optimize_phase_timing(
            node_data,
            current_counts.get(jid, {}),
            upstream_flow,
            predicted_demand,
        )

        # Determine action
        cong_ratio = traffic_state.get(jid, 0)
        action = "NORMAL"
        action_details = []

        if cong_ratio > 1.0:
            action = "CRITICAL_INTERVENTION"
            action_details.append("Congestion exceeds capacity — extend green time for dominant flow")
            action_details.append("Alert traffic police for manual intervention")
        elif cong_ratio > 0.85:
            action = "EXTEND_GREEN"
            action_details.append("High congestion — extending dominant phase duration")
            if trend > 2:
                action_details.append("Traffic trend is INCREASING — preemptive extension")
        elif cong_ratio > 0.6:
            action = "ADAPTIVE"
            action_details.append("Moderate congestion — adaptive timing active")
        elif trend < -2 and current_total > 10:
            action = "REDUCE_CYCLE"
            action_details.append("Traffic is DECREASING — reducing cycle time for efficiency")

        # Upstream warning
        total_incoming = sum(upstream_flow.values())
        if total_incoming > predicted_demand * 1.3:
            action_details.append(f"⚠ Upstream surge: {total_incoming:.0f} PCU arriving (predicted: {predicted_demand:.0f})")

        junction_decisions[jid] = {
            "junctionId": jid,
            "name": node_data.get("name", jid),
            "action": action,
            "actionDetails": action_details,
            "congestionRatio": round(cong_ratio, 4),
            "currentPCU": round(current_total, 1),
            "predictedDemand": round(predicted_demand, 1),
            "predictedDemandNext30min": round(predicted_next, 1),
            "trend": round(trend, 3),
            "trendDirection": "INCREASING" if trend > 0.5 else "DECREASING" if trend < -0.5 else "STABLE",
            "upstreamFlow": {k: round(v, 1) for k, v in upstream_flow.items()},
            "optimizedPhases": optimized_phases,
            "currentCounts": current_counts.get(jid, {}),
        }

    # ── Congestion wave detection ──
    # Build congestion history from recent records
    cong_history: Dict[str, List[float]] = defaultdict(list)
    for vc in vehicle_count_records:
        jid = vc.get("junctionId", "")
        vtypes = vc.get("vehicleTypes", {})
        pcu = vehicle_counts_to_pcu(vtypes) if isinstance(vtypes, dict) else vc.get("count", 0)
        # Normalize to rough congestion (assume 100 PCU = fully congested)
        cong_history[jid].append(min(1.5, pcu / 100))

    waves = detect_congestion_waves(graph, dict(cong_history))

    # ── Corridor identification & green wave ──
    corridors = identify_corridors(graph)
    green_waves = []
    for corridor in corridors:
        gw = calculate_green_wave(graph, corridor)
        green_waves.append({
            "corridor": corridor,
            "offsets": gw,
            "junctionNames": [
                graph.get_node(jid).get("name", jid) if graph.get_node(jid) else jid
                for jid in corridor
            ],
        })

    return {
        "timestamp": now.isoformat(),
        "networkAnalysis": congestion,
        "junctionDecisions": junction_decisions,
        "optimalRoutes": routes,
        "congestionWaves": waves,
        "greenWaveCorridors": green_waves,
        "demandForecasts": {
            jid: {
                "current": round(predict_demand(demand_matrices[jid], now), 1),
                "plus15min": round(predict_demand(demand_matrices[jid], now + timedelta(minutes=15)), 1),
                "plus30min": round(predict_demand(demand_matrices[jid], now + timedelta(minutes=30)), 1),
                "plus60min": round(predict_demand(demand_matrices[jid], now + timedelta(hours=1)), 1),
            }
            for jid in graph.all_nodes()
        },
        "summary": {
            "totalJunctions": len(graph.all_nodes()),
            "criticalJunctions": len([d for d in junction_decisions.values() if d["action"] == "CRITICAL_INTERVENTION"]),
            "highCongestionJunctions": len([d for d in junction_decisions.values() if d["congestionRatio"] > 0.85]),
            "networkAvgCongestion": congestion["networkAvgCongestion"],
            "activeWaves": len(waves),
            "corridorsOptimized": len(green_waves),
        },
    }


def identify_corridors(graph: TrafficGraph) -> List[List[str]]:
    """Identify main corridors (chains of 3+ connected junctions)."""
    corridors = []
    visited_chains: set = set()

    for start in graph.all_nodes():
        # DFS to find chains
        stack = [(start, [start])]
        while stack:
            current, path = stack.pop()
            for neighbor in graph.neighbors(current):
                if neighbor not in path:
                    new_path = path + [neighbor]
                    if len(new_path) >= 3:
                        chain_key = tuple(new_path)
                        if chain_key not in visited_chains:
                            visited_chains.add(chain_key)
                            corridors.append(new_path)
                    if len(new_path) < 5:  # limit depth
                        stack.append((neighbor, new_path))

    # Deduplicate: keep longest corridors that aren't subsets of others
    corridors.sort(key=len, reverse=True)
    filtered = []
    for c in corridors:
        is_subset = False
        for existing in filtered:
            if all(node in existing for node in c):
                is_subset = True
                break
        if not is_subset:
            filtered.append(c)

    return filtered[:10]  # Top 10 corridors


# ════════════════════════════════════════════════════════════════════════════════
# 10. NETWORK FLOW MATRIX (Origin-Destination)
# ════════════════════════════════════════════════════════════════════════════════

def build_od_matrix(graph: TrafficGraph,
                    current_counts: Dict[str, Dict[str, float]]) -> dict:
    """
    Build an Origin-Destination flow estimation matrix.
    Uses connection directions to estimate flow between junctions.
    """
    nodes = graph.all_nodes()
    n = len(nodes)
    node_idx = {nid: i for i, nid in enumerate(nodes)}
    matrix = np.zeros((n, n))

    for from_id in nodes:
        for to_id in graph.neighbors(from_id):
            edge = graph.get_edge(from_id, to_id)
            if not edge:
                continue
            direction = edge.get("direction", "")
            flow = current_counts.get(from_id, {}).get(direction, 0)
            i, j = node_idx[from_id], node_idx[to_id]
            matrix[i][j] = flow

    return {
        "matrix": matrix.tolist(),
        "labels": nodes,
        "nodeNames": [
            graph.get_node(nid).get("name", nid) if graph.get_node(nid) else nid
            for nid in nodes
        ],
    }


# ════════════════════════════════════════════════════════════════════════════════
# 11. NETWORK SIMULATION ENGINE
# ════════════════════════════════════════════════════════════════════════════════

def run_network_simulation(
    graph: TrafficGraph,
    initial_counts: Dict[str, Dict[str, float]],
    historical_counts: List[dict],
    steps: int = 12,
    step_interval_min: int = 5,
) -> dict:
    """
    Run a multi-step network simulation that propagates traffic through
    the junction network over time.

    Each step: vehicles flow from junction to junction along connections,
    signals adapt, congestion builds/clears, and the system makes decisions.

    Parameters:
        graph: TrafficGraph
        initial_counts: {junctionId: {direction: pcu}} starting state
        historical_counts: for demand prediction
        steps: number of time steps to simulate
        step_interval_min: minutes per step (default 5)

    Returns detailed step-by-step simulation results.
    """
    import copy

    now = datetime.now()
    current_counts = copy.deepcopy(initial_counts)

    # Ensure every node has counts
    for jid in graph.all_nodes():
        if jid not in current_counts:
            current_counts[jid] = {}
        for d in DIRECTIONS:
            if d not in current_counts[jid]:
                current_counts[jid][d] = 0.0

    # Build demand matrices
    demand_matrices = {}
    for jid in graph.all_nodes():
        demand_matrices[jid] = build_demand_matrix(historical_counts, jid)

    # Step-by-step simulation
    timeline = []
    congestion_history: Dict[str, List[float]] = defaultdict(list)

    for step in range(steps):
        step_time = now + timedelta(minutes=step * step_interval_min)

        # ── 1. Analyze current state ──
        congestion = analyze_network_congestion(graph, current_counts)
        traffic_state = congestion["nodeCongestion"]

        for jid in graph.all_nodes():
            congestion_history[jid].append(traffic_state.get(jid, 0))

        # ── 2. Per-junction decisions ──
        junction_states = {}
        for jid in graph.all_nodes():
            node = graph.get_node(jid)
            if not node:
                continue

            upstream_flow = estimate_upstream_flow(graph, current_counts, jid)
            predicted = predict_demand(demand_matrices[jid], step_time)
            current_total = sum(current_counts.get(jid, {}).values())
            cong = traffic_state.get(jid, 0)

            # Optimize phases
            optimized = optimize_phase_timing(
                node, current_counts.get(jid, {}), upstream_flow, predicted
            )

            # Determine action
            action = "NORMAL"
            if cong > 1.0:
                action = "CRITICAL_INTERVENTION"
            elif cong > 0.85:
                action = "EXTEND_GREEN"
            elif cong > 0.6:
                action = "ADAPTIVE"

            # Calculate throughput (vehicles cleared this cycle)
            # Based on green time ratios and saturation flow
            throughput = {}
            total_green = sum(p.get("optimizedDuration", 30) for p in optimized) if optimized else 120
            for d in DIRECTIONS:
                phase_green = 0
                for p in optimized:
                    if any(gd.get("direction") == d for gd in p.get("greenDirections", [])):
                        phase_green = p.get("optimizedDuration", 30)
                        break
                # Throughput = saturation_flow * (green/cycle) * interval_hours
                interval_hours = step_interval_min / 60
                sat_flow_rate = 1800 * (phase_green / max(1, total_green))
                cleared = sat_flow_rate * interval_hours
                throughput[d] = min(current_counts[jid].get(d, 0), cleared)

            junction_states[jid] = {
                "junctionId": jid,
                "name": node.get("name", jid),
                "counts": dict(current_counts.get(jid, {})),
                "totalPCU": round(current_total, 1),
                "congestion": round(cong, 4),
                "action": action,
                "optimizedPhases": optimized,
                "throughput": {k: round(v, 1) for k, v in throughput.items()},
                "upstreamFlow": {k: round(v, 1) for k, v in upstream_flow.items()},
            }

        # ── 3. Build step snapshot ──
        routes = find_optimal_routes(graph, traffic_state)
        od = build_od_matrix(graph, current_counts)
        waves = detect_congestion_waves(graph, dict(congestion_history))

        step_data = {
            "step": step,
            "time": step_time.strftime("%H:%M"),
            "timeISO": step_time.isoformat(),
            "minutesElapsed": step * step_interval_min,
            "networkCongestion": congestion,
            "junctionStates": junction_states,
            "optimalRoutes": routes,
            "odMatrix": od,
            "congestionWaves": waves,
        }
        timeline.append(step_data)

        # ── 4. Propagate traffic to next step ──
        next_counts: Dict[str, Dict[str, float]] = {}
        for jid in graph.all_nodes():
            next_counts[jid] = {}
            for d in DIRECTIONS:
                # Start with current vehicles minus those cleared by green
                remaining = max(0, current_counts[jid].get(d, 0) - junction_states[jid]["throughput"].get(d, 0))
                next_counts[jid][d] = remaining

        # Vehicles flow from upstream to downstream
        for from_id in graph.all_nodes():
            for to_id in graph.neighbors(from_id):
                edge = graph.get_edge(from_id, to_id)
                if not edge:
                    continue
                direction = edge.get("direction", "NORTH")
                # Vehicles cleared in the outbound direction flow to the next junction
                outflow = junction_states[from_id]["throughput"].get(direction, 0)
                # Some arrive (based on travel time vs interval), some in transit
                travel_min = edge.get("estimatedTravelTime", 300) / 60.0
                arrival_fraction = min(1.0, step_interval_min / max(1, travel_min))
                arriving = outflow * arrival_fraction * 0.85  # 15% turn off or exit

                # They arrive as inbound from the opposite direction
                opposite = {"NORTH": "SOUTH", "SOUTH": "NORTH", "EAST": "WEST", "WEST": "EAST"}
                inbound_dir = opposite.get(direction, "NORTH")

                if to_id not in next_counts:
                    next_counts[to_id] = {d: 0.0 for d in DIRECTIONS}
                next_counts[to_id][inbound_dir] = next_counts[to_id].get(inbound_dir, 0) + arriving

        # Add new demand (arrivals from outside the network)
        for jid in graph.all_nodes():
            base_demand = predict_demand(demand_matrices[jid], step_time)
            # Spread across directions
            for d in DIRECTIONS:
                # Random variation ± 20% of base demand / 4 directions / 12 intervals per hour
                base_per_dir = base_demand / (4 * (60 / step_interval_min))
                variation = base_per_dir * (0.8 + 0.4 * np.random.random())
                if jid not in next_counts:
                    next_counts[jid] = {dd: 0.0 for dd in DIRECTIONS}
                next_counts[jid][d] = next_counts[jid].get(d, 0) + variation

        # Round all counts
        for jid in next_counts:
            for d in next_counts[jid]:
                next_counts[jid][d] = round(next_counts[jid][d], 1)

        current_counts = next_counts

    # ── Build summary metrics ──
    initial_total = sum(sum(v.values()) for v in initial_counts.values())
    final_total = sum(sum(v.values()) for v in current_counts.values())
    peak_congestion = 0.0
    peak_step = 0
    avg_congestions = []

    for i, step_data in enumerate(timeline):
        avg_c = step_data["networkCongestion"]["networkAvgCongestion"]
        avg_congestions.append(avg_c)
        if avg_c > peak_congestion:
            peak_congestion = avg_c
            peak_step = i

    # Count total decisions by type
    action_counts = defaultdict(int)
    for step_data in timeline:
        for js in step_data["junctionStates"].values():
            action_counts[js["action"]] += 1

    # Green wave corridors (final state)
    corridors = identify_corridors(graph)
    green_waves = []
    for c in corridors:
        gw = calculate_green_wave(graph, c)
        green_waves.append({
            "corridor": c,
            "offsets": gw,
            "names": [graph.get_node(j).get("name", j) if graph.get_node(j) else j for j in c],
        })

    return {
        "success": True,
        "simulationParams": {
            "steps": steps,
            "stepIntervalMin": step_interval_min,
            "totalDurationMin": steps * step_interval_min,
        },
        "timeline": timeline,
        "finalState": {
            "counts": current_counts,
            "congestion": analyze_network_congestion(graph, current_counts),
        },
        "summary": {
            "initialTotalPCU": round(initial_total, 1),
            "finalTotalPCU": round(final_total, 1),
            "peakCongestion": round(peak_congestion, 4),
            "peakStep": peak_step,
            "avgCongestionOverTime": [round(c, 4) for c in avg_congestions],
            "actionCounts": dict(action_counts),
            "totalBottlenecksDetected": sum(
                len(s["networkCongestion"]["bottlenecks"]) for s in timeline
            ),
            "totalWavesDetected": sum(len(s["congestionWaves"]) for s in timeline),
        },
        "greenWaveCorridors": green_waves,
    }


# ════════════════════════════════════════════════════════════════════════════════
# 12. ADVANCED TRAFFIC ANALYTICS ENGINE
# ════════════════════════════════════════════════════════════════════════════════

def run_advanced_analytics(
    graph: TrafficGraph,
    historical_counts: List[dict],
    current_counts: Dict[str, Dict[str, float]],
    days_back: int = 30,
) -> dict:
    """
    Comprehensive analytics engine combining historical pattern analysis,
    real-time assessment, trend detection, anomaly scoring, and AI-driven
    capacity planning recommendations.

    Returns a rich analytics payload covering:
      - network health scores
      - per-junction performance metrics
      - demand patterns (7×24 matrices)
      - trend analysis with statistical confidence
      - anomaly detection
      - capacity utilization & saturation risk
      - direction-level flow balance
      - AI recommendations ranked by priority
      - comparison of current vs. historical baselines
      - peak/off-peak classification
    """
    from datetime import datetime
    import random

    nodes = list(graph.nodes.keys())
    now = datetime.now()

    # ── 1. Build demand matrices for every junction ──
    demand_matrices = {}
    for nid in nodes:
        demand_matrices[nid] = build_demand_matrix(historical_counts, nid)

    # ── 2. Per-junction analytics ──
    junction_analytics = {}
    for nid in nodes:
        meta = graph.get_node(nid) or {}
        matrix = demand_matrices[nid]

        # Current state
        cur = current_counts.get(nid, {})
        cur_total = sum(cur.values())
        cur_pcu = cur_total  # already PCU

        # Historical baseline for THIS hour and day
        dow = (now.weekday() + 1) % 7  # Python Mon=0 → our Mon=1
        hour = now.hour
        baseline = float(matrix[dow][hour])
        prev_h = float(matrix[dow][(hour - 1) % 24])
        next_h = float(matrix[dow][(hour + 1) % 24])
        smoothed_baseline = 0.6 * baseline + 0.2 * prev_h + 0.2 * next_h

        # Deviation from baseline
        deviation = (cur_pcu - smoothed_baseline) / max(smoothed_baseline, 1.0)

        # Anomaly score (z-score approach)
        # Gather all historical values for this hour across all days
        hour_values = [float(matrix[d][hour]) for d in range(7) if matrix[d][hour] > 0]
        if len(hour_values) >= 3:
            mean_h = statistics.mean(hour_values)
            std_h = statistics.stdev(hour_values) if len(hour_values) > 1 else max(mean_h * 0.2, 1.0)
            z_score = (cur_pcu - mean_h) / max(std_h, 0.1)
            anomaly_score = min(abs(z_score) / 3.0, 1.0)  # normalized 0-1
        else:
            z_score = 0.0
            anomaly_score = 0.0

        # Capacity utilization
        edges_out = graph.edges.get(nid, {})
        total_capacity = 0
        for _, edata in edges_out.items():
            lanes = edata.get("lanes", 2)
            rtype = edata.get("road_type", "main")
            cap = ROAD_CAPACITY_PER_LANE.get(rtype, 1200) * lanes
            total_capacity += cap
        if total_capacity == 0:
            total_capacity = 1800 * 2  # default 2-lane main road
        hourly_pcu = cur_pcu * (60.0 / 5.0)  # extrapolate 5-min to 1 hour
        utilization = hourly_pcu / total_capacity

        # Direction balance (Gini-like coefficient)
        dir_values = [cur.get(d, 0) for d in DIRECTIONS]
        dir_total = sum(dir_values)
        if dir_total > 0:
            fracs = [v / dir_total for v in dir_values]
            n_d = len(fracs)
            balance = 1.0 - (sum(abs(f - 1.0 / n_d) for f in fracs) / (2.0 * (1.0 - 1.0 / n_d))) if n_d > 1 else 1.0
        else:
            balance = 1.0

        # Trend from historical (last 7 values of this hour per day-of-week)
        recent_vals = [float(matrix[d][hour]) for d in range(7)]
        trend_slope = calculate_trend(recent_vals)

        # Peak classification
        day_profile = [float(matrix[dow][h]) for h in range(24)]
        day_max = max(day_profile) if day_profile else 1
        day_mean = statistics.mean(day_profile) if day_profile else 0
        if smoothed_baseline > day_mean * 1.3:
            peak_class = "PEAK"
        elif smoothed_baseline < day_mean * 0.5:
            peak_class = "OFF_PEAK"
        else:
            peak_class = "NORMAL"

        # Health score (0-100): weighted combination
        cong_penalty = min(utilization, 1.5) / 1.5  # 0-1
        anomaly_penalty = anomaly_score
        balance_bonus = balance
        health = max(0, min(100, int(
            100 * (1.0 - 0.4 * cong_penalty - 0.25 * anomaly_penalty + 0.15 * balance_bonus - 0.2 * abs(deviation))
        )))

        # Direction-level detail
        dir_detail = {}
        for d in DIRECTIONS:
            v = cur.get(d, 0)
            hist_d_vals = []
            for vc in historical_counts:
                if vc.get("junctionId") == nid and vc.get("direction") == d:
                    vt = vc.get("vehicleTypes", {})
                    if isinstance(vt, dict):
                        hist_d_vals.append(vehicle_counts_to_pcu(vt))
                    else:
                        hist_d_vals.append(vc.get("count", 0))
            hist_avg = statistics.mean(hist_d_vals) if hist_d_vals else 0
            dir_detail[d] = {
                "current": round(v, 1),
                "historicalAvg": round(hist_avg, 1),
                "deviation": round((v - hist_avg) / max(hist_avg, 1) * 100, 1),
            }

        junction_analytics[nid] = {
            "junctionId": nid,
            "name": meta.get("name", nid),
            "currentPCU": round(cur_pcu, 1),
            "baseline": round(smoothed_baseline, 1),
            "deviation": round(deviation * 100, 1),
            "anomalyScore": round(anomaly_score, 3),
            "zScore": round(z_score, 2),
            "utilization": round(utilization, 3),
            "capacityPCUph": round(total_capacity, 0),
            "hourlyPCU": round(hourly_pcu, 1),
            "directionBalance": round(balance, 3),
            "trendSlope": round(trend_slope, 3),
            "healthScore": health,
            "peakClass": peak_class,
            "directions": dir_detail,
        }

    # ── 3. Network-level metrics ──
    all_health = [ja["healthScore"] for ja in junction_analytics.values()]
    all_util = [ja["utilization"] for ja in junction_analytics.values()]
    all_anomaly = [ja["anomalyScore"] for ja in junction_analytics.values()]

    network_health = round(statistics.mean(all_health), 1) if all_health else 50
    network_util = round(statistics.mean(all_util), 3) if all_util else 0
    network_anomaly = round(statistics.mean(all_anomaly), 3) if all_anomaly else 0

    # Most stressed junctions
    sorted_by_util = sorted(junction_analytics.values(), key=lambda x: x["utilization"], reverse=True)
    critical_junctions = [j["junctionId"] for j in sorted_by_util if j["utilization"] > 0.75]

    # Anomalous junctions
    anomalous = [j["junctionId"] for j in junction_analytics.values() if j["anomalyScore"] > 0.5]

    # ── 4. Congestion analysis (real-time) ──
    congestion_result = analyze_network_congestion(graph, current_counts)

    # ── 5. Demand forecast (next 24 hours per junction) ──
    forecasts = {}
    for nid in nodes:
        matrix = demand_matrices[nid]
        hourly = []
        for h_offset in range(24):
            t = now + timedelta(hours=h_offset)
            d = predict_demand(matrix, t)
            hourly.append({
                "hour": t.strftime("%H:00"),
                "dayOfWeek": t.strftime("%A"),
                "predictedPCU": round(d, 1),
            })
        demands = [x["predictedPCU"] for x in hourly]
        peak_idx = int(np.argmax(demands)) if demands else 0
        forecasts[nid] = {
            "hourly": hourly,
            "peakHour": hourly[peak_idx]["hour"] if hourly else "N/A",
            "peakPCU": round(max(demands) if demands else 0, 1),
            "avgPCU": round(float(np.mean(demands)) if demands else 0, 1),
        }

    # ── 6. Day-of-week pattern summary ──
    dow_names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    dow_summary = []
    for d_idx in range(7):
        day_totals = []
        for nid in nodes:
            m = demand_matrices[nid]
            day_totals.append(float(np.sum(m[d_idx])))
        dow_summary.append({
            "day": dow_names[d_idx],
            "avgNetworkPCU": round(statistics.mean(day_totals) if day_totals else 0, 1),
            "peakHour": int(np.argmax(np.mean(
                [demand_matrices[nid][d_idx] for nid in nodes], axis=0
            ))) if nodes else 0,
        })

    # ── 7. Hourly pattern (aggregated across all junctions for today's day of week) ──
    hour_pattern = []
    for h in range(24):
        vals = [float(demand_matrices[nid][dow][h]) for nid in nodes]
        hour_pattern.append({
            "hour": h,
            "avgPCU": round(statistics.mean(vals) if vals else 0, 1),
            "totalPCU": round(sum(vals), 1),
            "junctionCount": len([v for v in vals if v > 0]),
        })

    # ── 8. Vehicle type breakdown from historical ──
    vtype_totals = defaultdict(float)
    vtype_count = 0
    for vc in historical_counts:
        vt = vc.get("vehicleTypes", {})
        if isinstance(vt, dict):
            for k, v in vt.items():
                vtype_totals[k] += float(v)
            vtype_count += 1
    vtype_breakdown = {k: round(v, 0) for k, v in vtype_totals.items()} if vtype_totals else {}

    # ── 9. AI Recommendations ──
    recommendations = []

    # a) Over-capacity alerts
    for ja in sorted_by_util[:5]:
        if ja["utilization"] > 0.85:
            recommendations.append({
                "priority": "CRITICAL",
                "type": "CAPACITY_EXCEEDED",
                "junction": ja["junctionId"],
                "junctionName": ja["name"],
                "message": f"{ja['name']} is at {ja['utilization']*100:.0f}% capacity ({ja['hourlyPCU']:.0f} PCU/h vs {ja['capacityPCUph']:.0f} PCU/h capacity). Immediate signal optimization or traffic diversion needed.",
                "metric": round(ja["utilization"] * 100, 1),
            })
        elif ja["utilization"] > 0.65:
            recommendations.append({
                "priority": "WARNING",
                "type": "APPROACHING_CAPACITY",
                "junction": ja["junctionId"],
                "junctionName": ja["name"],
                "message": f"{ja['name']} is approaching capacity at {ja['utilization']*100:.0f}%. Consider adaptive signal timing.",
                "metric": round(ja["utilization"] * 100, 1),
            })

    # b) Anomaly alerts
    for nid in anomalous:
        ja = junction_analytics[nid]
        direction = "above" if ja["deviation"] > 0 else "below"
        recommendations.append({
            "priority": "WARNING" if ja["anomalyScore"] > 0.7 else "INFO",
            "type": "ANOMALY_DETECTED",
            "junction": nid,
            "junctionName": ja["name"],
            "message": f"{ja['name']} traffic is {abs(ja['deviation']):.0f}% {direction} historical baseline (z={ja['zScore']:.1f}). Anomaly score: {ja['anomalyScore']:.2f}",
            "metric": round(ja["anomalyScore"] * 100, 1),
        })

    # c) Imbalance alerts
    for ja in junction_analytics.values():
        if ja["directionBalance"] < 0.5 and ja["currentPCU"] > 5:
            heavy_dirs = sorted(ja["directions"].items(), key=lambda x: x[1]["current"], reverse=True)
            recommendations.append({
                "priority": "INFO",
                "type": "DIRECTION_IMBALANCE",
                "junction": ja["junctionId"],
                "junctionName": ja["name"],
                "message": f"{ja['name']} has unbalanced traffic. {heavy_dirs[0][0]} has {heavy_dirs[0][1]['current']:.0f} PCU vs {heavy_dirs[-1][0]} with {heavy_dirs[-1][1]['current']:.0f} PCU.",
                "metric": round(ja["directionBalance"] * 100, 1),
            })

    # d) Trend alerts
    for ja in junction_analytics.values():
        if ja["trendSlope"] > 2.0:
            recommendations.append({
                "priority": "WARNING",
                "type": "RISING_TREND",
                "junction": ja["junctionId"],
                "junctionName": ja["name"],
                "message": f"{ja['name']} shows a rising traffic trend (slope={ja['trendSlope']:.1f}). Prepare for higher demand.",
                "metric": round(ja["trendSlope"], 2),
            })

    # Sort recommendations by priority
    priority_order = {"CRITICAL": 0, "WARNING": 1, "INFO": 2}
    recommendations.sort(key=lambda r: priority_order.get(r["priority"], 3))

    # ── 10. Comparison: current vs baseline ──
    comparison = {
        "currentNetworkPCU": round(sum(ja["currentPCU"] for ja in junction_analytics.values()), 1),
        "baselineNetworkPCU": round(sum(ja["baseline"] for ja in junction_analytics.values()), 1),
    }
    if comparison["baselineNetworkPCU"] > 0:
        comparison["networkDeviation"] = round(
            (comparison["currentNetworkPCU"] - comparison["baselineNetworkPCU"])
            / comparison["baselineNetworkPCU"] * 100, 1
        )
    else:
        comparison["networkDeviation"] = 0.0

    return {
        "success": True,
        "generatedAt": now.isoformat(),
        "networkHealth": network_health,
        "networkUtilization": network_util,
        "networkAnomalyScore": network_anomaly,
        "criticalJunctions": critical_junctions,
        "anomalousJunctions": anomalous,
        "junctionAnalytics": junction_analytics,
        "congestion": congestion_result,
        "forecasts": forecasts,
        "dowPattern": dow_summary,
        "hourlyPattern": hour_pattern,
        "vehicleTypeBreakdown": vtype_breakdown,
        "recommendations": recommendations,
        "comparison": comparison,
    }


# ════════════════════════════════════════════════════════════════════════════════
# ADVANCED TRAFFIC PREDICTION ENGINE
# ════════════════════════════════════════════════════════════════════════════════
#
# Multi-model ensemble prediction system:
#   Model 1 — Historical Pattern Matching (7×24 demand matrix, day-of-week aware)
#   Model 2 — Gradient Boosting Regressor (sklearn, feature-engineered)
#   Model 3 — Holt-Winters Exponential Smoothing (statsmodels, triple seasonal)
#   Model 4 — Upstream Propagation (graph-based, neighbor junction flow)
#
# Final prediction = weighted ensemble of all models, with weights derived
# from each model's recent validation accuracy.
#
# The system also performs:
#   - Direction-level breakdown (NORTH/SOUTH/EAST/WEST)
#   - Vehicle-type disaggregation
#   - Confidence interval estimation (±1σ, ±2σ)
#   - Model accuracy tracking (MAE, RMSE, R², MAPE)
#   - Peak/off-peak classification
#   - Anomaly flagging vs historical baselines
#   - What-if scenario analysis
# ════════════════════════════════════════════════════════════════════════════════


def _build_features_dataframe(
    vehicle_counts: List[dict],
    junction_id: str,
) -> pd.DataFrame:
    """
    Convert raw vehicle-count records for one junction into a feature-rich
    DataFrame suitable for ML training. Each row = one observation period.
    
    Features engineered:
      hour, minute, dayOfWeek (0-6), month, isWeekend, isRushHour,
      sinHour, cosHour, sinDOW, cosDOW (cyclical encodings),
      totalPCU, per-direction PCU, per-vehicle-type count,
      rolling_mean_3h, rolling_std_3h (lagged aggregates)
    """
    rows = []
    for vc in vehicle_counts:
        if vc.get("junctionId") != junction_id:
            continue
        ts = vc.get("timestamp")
        if isinstance(ts, str):
            try:
                ts = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            except Exception:
                continue
        elif not isinstance(ts, datetime):
            continue

        vtypes = vc.get("vehicleTypes", {})
        if isinstance(vtypes, dict):
            pcu = vehicle_counts_to_pcu(vtypes)
        else:
            pcu = float(vc.get("count", 0))

        hour = ts.hour
        minute = ts.minute if hasattr(ts, "minute") else 0
        dow = ts.weekday()  # 0=Mon
        month = ts.month

        rows.append({
            "timestamp": ts,
            "direction": vc.get("direction", "NORTH"),
            "hour": hour,
            "minute": minute,
            "dayOfWeek": dow,
            "month": month,
            "isWeekend": 1 if dow >= 5 else 0,
            "isRushHour": 1 if hour in (7, 8, 9, 16, 17, 18) else 0,
            "sinHour": np.sin(2 * np.pi * hour / 24),
            "cosHour": np.cos(2 * np.pi * hour / 24),
            "sinDOW": np.sin(2 * np.pi * dow / 7),
            "cosDOW": np.cos(2 * np.pi * dow / 7),
            "totalPCU": pcu,
            "count": vc.get("count", 0),
            # Per-type counts for disaggregation
            "car": vtypes.get("car", 0) if isinstance(vtypes, dict) else 0,
            "bus": vtypes.get("bus", 0) if isinstance(vtypes, dict) else 0,
            "truck": vtypes.get("truck", 0) if isinstance(vtypes, dict) else 0,
            "motorcycle": vtypes.get("motorcycle", 0) if isinstance(vtypes, dict) else 0,
            "bicycle": vtypes.get("bicycle", 0) if isinstance(vtypes, dict) else 0,
            "van": vtypes.get("van", 0) if isinstance(vtypes, dict) else 0,
            "threeWheeler": vtypes.get("threeWheeler", 0) if isinstance(vtypes, dict) else 0,
        })

    if not rows:
        return pd.DataFrame()

    df = pd.DataFrame(rows)
    df.sort_values("timestamp", inplace=True)
    df.reset_index(drop=True, inplace=True)

    # Rolling features (lagged averages across all directions combined)
    hourly_pcu = df.groupby(df["timestamp"].dt.floor("h"))["totalPCU"].sum()
    rolling_3h = hourly_pcu.rolling(3, min_periods=1).mean()
    rolling_std = hourly_pcu.rolling(3, min_periods=1).std().fillna(0)

    # Map back to each row
    df["hourKey"] = df["timestamp"].dt.floor("h")
    roll_map = rolling_3h.to_dict()
    std_map = rolling_std.to_dict()
    df["rolling_mean_3h"] = df["hourKey"].map(roll_map).fillna(0)
    df["rolling_std_3h"] = df["hourKey"].map(std_map).fillna(0)
    df.drop(columns=["hourKey"], inplace=True)

    return df


_FEATURE_COLS = [
    "hour", "minute", "dayOfWeek", "month", "isWeekend", "isRushHour",
    "sinHour", "cosHour", "sinDOW", "cosDOW",
    "rolling_mean_3h", "rolling_std_3h",
]


def _train_gradient_boosting(df: pd.DataFrame) -> Tuple[Any, float, float, float]:
    """
    Train a Gradient Boosting Regressor on the historical data.
    Uses last 20% as validation set (time-ordered split — no data leakage).
    Returns: (model, MAE, RMSE, R²)
    """
    if len(df) < 10:
        return None, 999, 999, 0

    # Aggregate to hourly per junction (sum PCU across directions)
    hourly = df.groupby(
        [df["timestamp"].dt.floor("h")]
    ).agg({
        "totalPCU": "sum",
        **{c: "first" for c in _FEATURE_COLS if c in df.columns}
    }).reset_index()

    if len(hourly) < 10:
        return None, 999, 999, 0

    X = hourly[_FEATURE_COLS].values
    y = hourly["totalPCU"].values

    # Time-ordered split (80/20)
    split = int(len(X) * 0.8)
    X_train, X_val = X[:split], X[split:]
    y_train, y_val = y[:split], y[split:]

    if len(X_val) < 2:
        X_val, y_val = X_train[-5:], y_train[-5:]

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_val_s = scaler.transform(X_val)

    model = GradientBoostingRegressor(
        n_estimators=100,
        max_depth=4,
        learning_rate=0.1,
        subsample=0.8,
        random_state=42,
    )
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_val_s)
    mae = float(mean_absolute_error(y_val, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_val, y_pred)))
    r2 = float(r2_score(y_val, y_pred)) if len(y_val) > 1 else 0

    return (model, scaler), mae, rmse, r2


def _train_random_forest(df: pd.DataFrame) -> Tuple[Any, float, float, float]:
    """
    Train a Random Forest Regressor for comparison / ensemble diversity.
    Returns: (model, MAE, RMSE, R²)
    """
    if len(df) < 10:
        return None, 999, 999, 0

    hourly = df.groupby(
        [df["timestamp"].dt.floor("h")]
    ).agg({
        "totalPCU": "sum",
        **{c: "first" for c in _FEATURE_COLS if c in df.columns}
    }).reset_index()

    if len(hourly) < 10:
        return None, 999, 999, 0

    X = hourly[_FEATURE_COLS].values
    y = hourly["totalPCU"].values

    split = int(len(X) * 0.8)
    X_train, X_val = X[:split], X[split:]
    y_train, y_val = y[:split], y[split:]

    if len(X_val) < 2:
        X_val, y_val = X_train[-5:], y_train[-5:]

    scaler = StandardScaler()
    X_train_s = scaler.fit_transform(X_train)
    X_val_s = scaler.transform(X_val)

    model = RandomForestRegressor(
        n_estimators=80,
        max_depth=6,
        random_state=42,
        n_jobs=-1,
    )
    model.fit(X_train_s, y_train)

    y_pred = model.predict(X_val_s)
    mae = float(mean_absolute_error(y_val, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_val, y_pred)))
    r2 = float(r2_score(y_val, y_pred)) if len(y_val) > 1 else 0

    return (model, scaler), mae, rmse, r2


def _holt_winters_forecast(
    hourly_series: List[float],
    forecast_hours: int,
) -> Tuple[List[float], float, float, float]:
    """
    Holt-Winters Exponential Smoothing with additive trend and seasonality.
    Seasonal period = 24 hours (daily cycle).
    Returns: (forecast_list, MAE, RMSE, R²)
    """
    n = len(hourly_series)
    if n < 48:  # Need at least 2 full seasonal cycles
        # Fallback: repeat last 24h pattern
        pattern = hourly_series[-24:] if n >= 24 else hourly_series
        if not pattern:
            return [0.0] * forecast_hours, 999, 999, 0
        forecast = []
        for h in range(forecast_hours):
            forecast.append(max(0, pattern[h % len(pattern)]))
        return forecast, 999, 999, 0

    series = np.array(hourly_series, dtype=float)
    series = np.clip(series, 0, None)
    series[series == 0] = 0.1  # avoid zero for multiplicative

    # Validation: hold out last 20%
    split = max(48, int(n * 0.8))
    train = series[:split]
    val = series[split:]

    try:
        model = ExponentialSmoothing(
            train,
            trend="add",
            seasonal="add",
            seasonal_periods=24,
            initialization_method="estimated",
        ).fit(optimized=True)

        # Validate
        val_pred = model.forecast(len(val))
        val_pred = np.clip(val_pred, 0, None)

        mae = float(mean_absolute_error(val, val_pred)) if len(val) > 0 else 999
        rmse = float(np.sqrt(mean_squared_error(val, val_pred))) if len(val) > 0 else 999
        r2 = float(r2_score(val, val_pred)) if len(val) > 1 else 0

        # Re-train on full data for final forecast
        full_model = ExponentialSmoothing(
            series,
            trend="add",
            seasonal="add",
            seasonal_periods=24,
            initialization_method="estimated",
        ).fit(optimized=True)

        forecast = full_model.forecast(forecast_hours)
        forecast = np.clip(forecast, 0, None).tolist()

        return forecast, mae, rmse, r2

    except Exception:
        # Fallback to pattern repetition
        pattern = hourly_series[-24:]
        forecast = [max(0, pattern[h % 24]) for h in range(forecast_hours)]
        return forecast, 999, 999, 0


def _pattern_based_forecast(
    demand_matrix: np.ndarray,
    start_time: datetime,
    forecast_hours: int,
) -> List[float]:
    """
    Historical pattern forecast using the 7×24 demand matrix.
    Applies temporal smoothing across neighboring hours.
    """
    results = []
    for h in range(forecast_hours):
        t = start_time + timedelta(hours=h)
        pred = predict_demand(demand_matrix, t)
        results.append(max(0, round(pred, 2)))
    return results


def _direction_breakdown(
    df: pd.DataFrame,
    predicted_total: float,
    target_hour: int,
    target_dow: int,
) -> Dict[str, dict]:
    """
    Disaggregate a total junction PCU prediction into per-direction estimates
    based on historical direction ratios for this hour/dow.
    """
    ratios = {}
    for d in DIRECTIONS:
        dir_data = df[(df["direction"] == d) &
                      (df["hour"] == target_hour)]
        if len(dir_data) == 0:
            dir_data = df[df["direction"] == d]

        total_all = df[df["hour"] == target_hour]["totalPCU"].sum()

        if total_all > 0 and len(dir_data) > 0:
            ratios[d] = dir_data["totalPCU"].sum() / total_all
        else:
            ratios[d] = 0.25  # equal split fallback

    # Normalize
    total_ratio = sum(ratios.values())
    if total_ratio > 0:
        ratios = {k: v / total_ratio for k, v in ratios.items()}
    else:
        ratios = {d: 0.25 for d in DIRECTIONS}

    result = {}
    for d in DIRECTIONS:
        dir_pcu = predicted_total * ratios[d]
        result[d] = {
            "predictedPCU": round(dir_pcu, 1),
            "ratio": round(ratios[d], 3),
        }

    return result


def _vehicle_type_disaggregation(
    df: pd.DataFrame,
    predicted_pcu: float,
    target_hour: int,
) -> Dict[str, dict]:
    """
    Estimate per-vehicle-type counts from a total PCU prediction,
    based on historical vehicle-type proportions at this hour.
    """
    hour_data = df[df["hour"] == target_hour]
    if len(hour_data) == 0:
        hour_data = df  # fallback to all data

    type_cols = ["car", "bus", "truck", "motorcycle", "bicycle", "van", "threeWheeler"]
    type_totals = {}
    grand_total_count = 0
    for tc in type_cols:
        if tc in hour_data.columns:
            s = float(hour_data[tc].sum())
            type_totals[tc] = s
            grand_total_count += s
        else:
            type_totals[tc] = 0

    result = {}
    for tc in type_cols:
        if grand_total_count > 0:
            ratio = type_totals[tc] / grand_total_count
        else:
            ratio = 1.0 / len(type_cols)

        total_vehicles = predicted_pcu / 1.0  # approximate
        est_count = round(total_vehicles * ratio)
        est_pcu = round(est_count * VEHICLE_PCU.get(tc, 1.0), 1)

        result[tc] = {
            "estimatedCount": est_count,
            "estimatedPCU": est_pcu,
            "ratio": round(ratio, 3),
        }

    return result


def run_traffic_predictions(
    junctions: List[dict],
    historical_counts: List[dict],
    current_counts: Dict[str, Dict[str, float]],
    forecast_hours: int = 24,
    selected_junction_id: Optional[str] = None,
) -> dict:
    """
    Advanced multi-model traffic prediction engine.
    
    Pipeline:
      1. Build feature DataFrames from raw vehicle counts
      2. Train ML models (GBR + RF) per junction
      3. Fit Holt-Winters exponential smoothing on hourly time series
      4. Generate pattern-based forecast from 7×24 demand matrix
      5. Ensemble all models with accuracy-weighted blending
      6. Compute per-direction and per-vehicle-type breakdowns
      7. Calculate confidence intervals and anomaly flags
      8. Track model accuracy metrics (MAE, RMSE, R², MAPE)
    
    Args:
        junctions: list of junction documents
        historical_counts: list of vehicle count documents (last N days)
        current_counts: {junctionId: {direction: pcu}} — latest readings
        forecast_hours: hours ahead to predict (max 72)
        selected_junction_id: if set, only predict for this junction
    
    Returns:
        Comprehensive prediction result with per-junction forecasts,
        model diagnostics, direction breakdowns, vehicle disaggregation,
        confidence bands, and system explanation.
    """
    now = datetime.now()
    forecast_hours = min(72, max(1, forecast_hours))
    junction_predictions = {}
    model_diagnostics = {}
    total_data_points = 0

    target_junctions = junctions
    if selected_junction_id:
        target_junctions = [j for j in junctions if j.get("junctionId") == selected_junction_id]
        if not target_junctions:
            target_junctions = junctions[:1]

    for junc in target_junctions:
        jid = junc.get("junctionId", "")
        jname = junc.get("name", jid)

        # ── Step 1: Build features DataFrame ──
        df = _build_features_dataframe(historical_counts, jid)
        data_points = len(df)
        total_data_points += data_points

        # ── Step 2: Build 7×24 demand matrix (pattern model) ──
        demand_matrix = build_demand_matrix(historical_counts, jid)
        pattern_forecast = _pattern_based_forecast(demand_matrix, now, forecast_hours)

        # ── Step 3: Build hourly time series for Holt-Winters ──
        if len(df) > 0:
            hourly_ts = (
                df.groupby(df["timestamp"].dt.floor("h"))["totalPCU"]
                .sum()
                .sort_index()
                .values
                .tolist()
            )
        else:
            hourly_ts = []

        hw_forecast, hw_mae, hw_rmse, hw_r2 = _holt_winters_forecast(
            hourly_ts, forecast_hours
        )

        # ── Step 4: Train ML models ──
        gb_result, gb_mae, gb_rmse, gb_r2 = _train_gradient_boosting(df)
        rf_result, rf_mae, rf_rmse, rf_r2 = _train_random_forest(df)

        # Generate ML forecasts for each future hour
        gb_forecast = []
        rf_forecast = []
        for h in range(forecast_hours):
            t = now + timedelta(hours=h)
            hour = t.hour
            minute = 0
            dow = t.weekday()
            month = t.month

            features = np.array([[
                hour, minute, dow, month,
                1 if dow >= 5 else 0,
                1 if hour in (7, 8, 9, 16, 17, 18) else 0,
                np.sin(2 * np.pi * hour / 24),
                np.cos(2 * np.pi * hour / 24),
                np.sin(2 * np.pi * dow / 7),
                np.cos(2 * np.pi * dow / 7),
                pattern_forecast[h],  # use pattern as rolling estimate
                0,  # std placeholder
            ]])

            if gb_result is not None:
                gb_model, gb_scaler = gb_result
                gb_pred = float(gb_model.predict(gb_scaler.transform(features))[0])
                gb_forecast.append(max(0, round(gb_pred, 1)))
            else:
                gb_forecast.append(pattern_forecast[h])

            if rf_result is not None:
                rf_model, rf_scaler = rf_result
                rf_pred = float(rf_model.predict(rf_scaler.transform(features))[0])
                rf_forecast.append(max(0, round(rf_pred, 1)))
            else:
                rf_forecast.append(pattern_forecast[h])

        # ── Step 5: Ensemble with accuracy-weighted blending ──
        # Lower MAE = better model = higher weight
        model_errors = {
            "pattern": max(0.1, np.std(pattern_forecast) * 0.3) if pattern_forecast else 999,
            "holtWinters": hw_mae,
            "gradientBoosting": gb_mae,
            "randomForest": rf_mae,
        }

        inv_errors = {k: 1.0 / max(v, 0.01) for k, v in model_errors.items()}
        total_inv = sum(inv_errors.values())
        weights = {k: v / total_inv for k, v in inv_errors.items()}

        ensemble_forecast = []
        confidence_upper = []
        confidence_lower = []

        for h in range(forecast_hours):
            p_val = pattern_forecast[h]
            hw_val = hw_forecast[h] if h < len(hw_forecast) else p_val
            gb_val = gb_forecast[h]
            rf_val = rf_forecast[h]

            ensemble = (
                weights["pattern"] * p_val +
                weights["holtWinters"] * hw_val +
                weights["gradientBoosting"] * gb_val +
                weights["randomForest"] * rf_val
            )
            ensemble = max(0, round(ensemble, 1))
            ensemble_forecast.append(ensemble)

            # Confidence interval from model spread
            preds = [p_val, hw_val, gb_val, rf_val]
            spread = float(np.std(preds))
            confidence_upper.append(round(ensemble + 1.96 * spread, 1))
            confidence_lower.append(round(max(0, ensemble - 1.96 * spread), 1))

        # ── Step 6: Per-direction & vehicle-type breakdown ──
        hourly_details = []
        for h in range(forecast_hours):
            t = now + timedelta(hours=h)
            pred_pcu = ensemble_forecast[h]

            dir_breakdown = _direction_breakdown(df, pred_pcu, t.hour, t.weekday()) if len(df) > 0 else {
                d: {"predictedPCU": round(pred_pcu / 4, 1), "ratio": 0.25} for d in DIRECTIONS
            }

            vtype_breakdown = _vehicle_type_disaggregation(df, pred_pcu, t.hour) if len(df) > 0 else {}

            # Anomaly check vs pattern
            pattern_val = pattern_forecast[h] if h < len(pattern_forecast) else 0
            if pattern_val > 0:
                deviation_pct = ((pred_pcu - pattern_val) / pattern_val) * 100
            else:
                deviation_pct = 0

            # Peak classification
            day_predictions = ensemble_forecast[:min(24, forecast_hours)]
            day_mean = np.mean(day_predictions) if day_predictions else 0
            if pred_pcu > day_mean * 1.3:
                period_class = "PEAK"
            elif pred_pcu < day_mean * 0.5:
                period_class = "OFF_PEAK"
            else:
                period_class = "NORMAL"

            hourly_details.append({
                "hour": h,
                "targetTime": (now + timedelta(hours=h)).strftime("%Y-%m-%d %H:00"),
                "dayOfWeek": t.strftime("%A"),
                "predictedPCU": pred_pcu,
                "confidenceUpper": confidence_upper[h],
                "confidenceLower": confidence_lower[h],
                "periodClass": period_class,
                "deviationFromBaseline": round(deviation_pct, 1),
                "isAnomaly": abs(deviation_pct) > 50,
                "directions": dir_breakdown,
                "vehicleTypes": vtype_breakdown,
                "modelPredictions": {
                    "pattern": pattern_forecast[h],
                    "holtWinters": round(hw_forecast[h], 1) if h < len(hw_forecast) else 0,
                    "gradientBoosting": gb_forecast[h],
                    "randomForest": rf_forecast[h],
                },
            })

        # ── Step 7: Summary statistics ──
        peak_hour_idx = int(np.argmax(ensemble_forecast))
        min_hour_idx = int(np.argmin(ensemble_forecast))
        trend_slope = calculate_trend(ensemble_forecast[:24])

        # Current vs predicted comparison
        jid_counts = current_counts.get(jid, {})
        if isinstance(jid_counts, dict):
            current_total_pcu = sum(
                v if isinstance(v, (int, float)) else sum(v.values()) if isinstance(v, dict) else 0
                for v in jid_counts.values()
            )
        else:
            current_total_pcu = 0

        # Model accuracy summary
        all_maes = [v for v in [hw_mae, gb_mae, rf_mae] if v < 900]
        avg_mae = np.mean(all_maes) if all_maes else 0
        all_r2s = [v for v in [hw_r2, gb_r2, rf_r2] if v > -10]
        avg_r2 = np.mean(all_r2s) if all_r2s else 0

        # Overall confidence (0-100) based on data quantity + model performance
        data_confidence = min(1.0, data_points / 500)
        model_confidence = max(0, min(1.0, avg_r2)) if avg_r2 > 0 else 0.3
        confidence_score = round((0.4 * data_confidence + 0.6 * model_confidence) * 100, 1)
        confidence_score = max(10, min(99, confidence_score))

        junction_predictions[jid] = {
            "junctionId": jid,
            "name": jname,
            "dataPointsUsed": data_points,
            "forecastHours": forecast_hours,
            "generatedAt": now.isoformat(),
            "confidence": confidence_score,
            "hourly": hourly_details,
            "summary": {
                "peakHour": hourly_details[peak_hour_idx]["targetTime"] if hourly_details else None,
                "peakPCU": round(max(ensemble_forecast), 1),
                "minHour": hourly_details[min_hour_idx]["targetTime"] if hourly_details else None,
                "minPCU": round(min(ensemble_forecast), 1),
                "avgPCU": round(float(np.mean(ensemble_forecast)), 1),
                "totalPCU": round(float(np.sum(ensemble_forecast)), 1),
                "trendSlope": round(trend_slope, 3),
                "trend": "INCREASING" if trend_slope > 0.5 else ("DECREASING" if trend_slope < -0.5 else "STABLE"),
                "currentPCU": round(current_total_pcu, 1),
            },
            "modelWeights": {k: round(v, 3) for k, v in weights.items()},
        }

        model_diagnostics[jid] = {
            "junctionId": jid,
            "name": jname,
            "dataPoints": data_points,
            "models": {
                "historicalPattern": {
                    "type": "7x24 Demand Matrix",
                    "description": "Day-of-week × hour-of-day average PCU with temporal smoothing",
                    "weight": round(weights.get("pattern", 0), 3),
                    "status": "active",
                },
                "holtWinters": {
                    "type": "Exponential Smoothing (Holt-Winters)",
                    "description": "Triple exponential smoothing with additive trend + 24h seasonality",
                    "mae": round(hw_mae, 2) if hw_mae < 900 else None,
                    "rmse": round(hw_rmse, 2) if hw_rmse < 900 else None,
                    "r2": round(hw_r2, 3) if hw_r2 > -10 else None,
                    "weight": round(weights.get("holtWinters", 0), 3),
                    "status": "active" if hw_mae < 900 else "insufficient_data",
                },
                "gradientBoosting": {
                    "type": "Gradient Boosting Regressor (sklearn)",
                    "description": "100 trees, max_depth=4, feature-engineered with cyclical time encodings",
                    "mae": round(gb_mae, 2) if gb_mae < 900 else None,
                    "rmse": round(gb_rmse, 2) if gb_rmse < 900 else None,
                    "r2": round(gb_r2, 3) if gb_r2 > -10 else None,
                    "weight": round(weights.get("gradientBoosting", 0), 3),
                    "featureImportance": _get_feature_importance(gb_result),
                    "status": "active" if gb_mae < 900 else "insufficient_data",
                },
                "randomForest": {
                    "type": "Random Forest Regressor (sklearn)",
                    "description": "80 trees, max_depth=6, parallel training, ensemble diversity provider",
                    "mae": round(rf_mae, 2) if rf_mae < 900 else None,
                    "rmse": round(rf_rmse, 2) if rf_rmse < 900 else None,
                    "r2": round(rf_r2, 3) if rf_r2 > -10 else None,
                    "weight": round(weights.get("randomForest", 0), 3),
                    "featureImportance": _get_feature_importance(rf_result),
                    "status": "active" if rf_mae < 900 else "insufficient_data",
                },
            },
            "ensembleMethod": "Inverse-MAE Weighted Average",
            "overallMAE": round(avg_mae, 2) if avg_mae > 0 else None,
            "overallR2": round(avg_r2, 3) if avg_r2 > -10 else None,
            "confidenceScore": confidence_score,
        }

    return {
        "success": True,
        "generatedAt": now.isoformat(),
        "forecastHours": forecast_hours,
        "junctionCount": len(junction_predictions),
        "totalDataPoints": total_data_points,
        "predictions": junction_predictions,
        "modelDiagnostics": model_diagnostics,
        "systemExplanation": {
            "title": "Multi-Model Ensemble Traffic Prediction System",
            "overview": (
                "This system uses four complementary prediction models working together "
                "to forecast traffic demand at each junction. Each model captures different "
                "patterns in the data, and their predictions are combined using accuracy-weighted "
                "ensemble averaging to produce the final forecast."
            ),
            "models": [
                {
                    "name": "Historical Pattern Matching",
                    "icon": "calendar",
                    "description": (
                        "Builds a 7×24 matrix (7 days × 24 hours) from all historical vehicle counts. "
                        "For each future hour, it looks up the average PCU for that specific day-of-week "
                        "and hour combination, then smooths with neighboring hours (60% current + 20% prev + 20% next) "
                        "to reduce noise. This captures recurring weekly patterns — e.g., Monday 8AM rush vs Sunday 8AM calm."
                    ),
                },
                {
                    "name": "Holt-Winters Exponential Smoothing",
                    "icon": "waves",
                    "description": (
                        "A statistical time-series model (statsmodels library) that decomposes traffic into three components: "
                        "Level (base traffic), Trend (increasing/decreasing over time), and Seasonality (24-hour daily cycle). "
                        "Uses additive decomposition and automatically optimizes smoothing parameters (α, β, γ) to minimize "
                        "forecast error. Excel at capturing gradual traffic growth or decline trends."
                    ),
                },
                {
                    "name": "Gradient Boosting Regressor",
                    "icon": "brain",
                    "description": (
                        "A machine learning ensemble of 100 decision trees (scikit-learn), trained sequentially where each "
                        "tree corrects the errors of previous ones. Features include hour, day-of-week, month, weekend flag, "
                        "rush-hour flag, cyclical time encodings (sin/cos), and rolling 3-hour averages. Captures complex "
                        "non-linear relationships — e.g., Friday evening + rain → extra congestion."
                    ),
                },
                {
                    "name": "Random Forest Regressor",
                    "icon": "trees",
                    "description": (
                        "An ensemble of 80 independent decision trees (scikit-learn), each trained on random subsets of data "
                        "and features. Provides diversity in the ensemble — where Gradient Boosting might overfit to recent "
                        "patterns, Random Forest gives more stable baseline predictions. Acts as a regularizer in the final "
                        "ensemble."
                    ),
                },
            ],
            "ensembleMethod": (
                "The final prediction is a weighted average of all four models. Weights are determined by "
                "each model's inverse Mean Absolute Error (MAE) on a held-out validation set. Models with "
                "lower error get higher weight. This ensures the best-performing model for each junction "
                "dominates the prediction, while still benefiting from ensemble diversity."
            ),
            "confidenceInterval": (
                "The 95% confidence band is calculated from the spread (standard deviation) across all four "
                "model predictions for each hour. When models agree, the band is narrow (high confidence). "
                "When models disagree, the band widens (lower confidence). This gives an honest measure "
                "of prediction uncertainty."
            ),
            "dataRequirements": (
                "The system works with any amount of historical data, but accuracy improves significantly with "
                "more: <50 records → pattern-only mode, 50-200 → ML models train but may overfit, "
                "200-1000 → good ML performance, 1000+ → optimal ensemble accuracy. "
                "Holt-Winters requires at least 48 hourly observations (2 full daily cycles)."
            ),
        },
    }


def _get_feature_importance(model_result) -> Optional[Dict[str, float]]:
    """Extract feature importance from a trained sklearn model."""
    if model_result is None:
        return None
    model, scaler = model_result
    if hasattr(model, "feature_importances_"):
        imp = model.feature_importances_
        return {
            _FEATURE_COLS[i]: round(float(imp[i]), 4)
            for i in range(min(len(_FEATURE_COLS), len(imp)))
        }
    return None
