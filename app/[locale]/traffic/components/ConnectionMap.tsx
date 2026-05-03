"use client";

import { useState, useEffect, useRef } from "react";
import { MapPin, Route, AlertTriangle, CheckCircle } from "lucide-react";

interface Junction {
  junctionId: string;
  name: string;
  latitude: number;
  longitude: number;
  status: string;
}

interface Connection {
  _id: string;
  fromJunction: string;
  toJunction: string;
  distance: number;
  roadType: string;
  lanes: number;
  maxSpeed: number;
}

interface RealTimeData {
  [connectionId: string]: {
    vehicleCount: number;
    avgSpeed: number;
    congestionLevel: number;
    avgTravelTime: number;
  };
}

interface ConnectionMapProps {
  junctions: Junction[];
  connections: Connection[];
  realTimeData: RealTimeData;
}

export function ConnectionMap({ junctions, connections, realTimeData }: ConnectionMapProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [selectedConnection, setSelectedConnection] = useState<string | null>(null);
  const [hoveredJunction, setHoveredJunction] = useState<string | null>(null);

  // Mock coordinates for junctions (in a real app, these would come from the database)
  const getJunctionPosition = (junctionId: string) => {
    const mockPositions: { [key: string]: { x: number; y: number } } = {
      "J001": { x: 100, y: 100 },
      "J002": { x: 300, y: 100 },
      "J003": { x: 500, y: 100 },
      "J004": { x: 200, y: 250 },
      "J005": { x: 400, y: 250 },
      "J006": { x: 100, y: 400 },
      "J007": { x: 300, y: 400 },
      "J008": { x: 500, y: 400 },
    };
    return mockPositions[junctionId] || { x: Math.random() * 500 + 50, y: Math.random() * 300 + 50 };
  };

  const getConnectionStatus = (connectionId: string) => {
    const data = realTimeData[connectionId];
    if (!data) return { status: "unknown", color: "#6b7280", congestion: 0 };

    const congestion = data.congestionLevel || 0;
    if (congestion > 80) return { status: "heavy", color: "#ef4444", congestion };
    if (congestion > 50) return { status: "moderate", color: "#f97316", congestion };
    return { status: "light", color: "#22c55e", congestion };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw connections first (behind junctions)
    if (connections && Array.isArray(connections)) {
      connections.forEach((connection) => {
        const fromPos = getJunctionPosition(connection.fromJunction);
        const toPos = getJunctionPosition(connection.toJunction);
        const status = getConnectionStatus(connection._id);

        // Draw connection line
        ctx.beginPath();
        ctx.moveTo(fromPos.x, fromPos.y);
        ctx.lineTo(toPos.x, toPos.y);
        ctx.strokeStyle = status.color;
        ctx.lineWidth = selectedConnection === connection._id ? 4 : 2;
        ctx.stroke();

        // Draw traffic flow indicator
        const midX = (fromPos.x + toPos.x) / 2;
        const midY = (fromPos.y + toPos.y) / 2;
        const angle = Math.atan2(toPos.y - fromPos.y, toPos.x - fromPos.x);

        ctx.save();
        ctx.translate(midX, midY);
        ctx.rotate(angle);

        // Draw arrow
        ctx.beginPath();
        ctx.moveTo(-10, -3);
        ctx.lineTo(0, 0);
        ctx.lineTo(-10, 3);
        ctx.closePath();
        ctx.fillStyle = status.color;
        ctx.fill();

        ctx.restore();

        // Draw congestion indicator if high
        if (status.congestion > 70) {
          ctx.beginPath();
          ctx.arc(midX, midY, 8, 0, 2 * Math.PI);
          ctx.fillStyle = "rgba(239, 68, 68, 0.3)";
          ctx.fill();
          ctx.strokeStyle = "#ef4444";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
      });
    }

    // Draw junctions
    if (junctions && Array.isArray(junctions)) {
      junctions.forEach((junction) => {
        const pos = getJunctionPosition(junction.junctionId);
        const isHovered = hoveredJunction === junction.junctionId;

        // Junction circle
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, isHovered ? 12 : 10, 0, 2 * Math.PI);
        ctx.fillStyle = junction.status === "active" ? "#0ea5e9" : "#6b7280";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Junction label
        ctx.fillStyle = "#f0f4f8";
        ctx.font = "12px Arial";
        ctx.textAlign = "center";
        ctx.fillText(junction.name, pos.x, pos.y + 25);
      });
    }

  }, [junctions, connections, realTimeData, selectedConnection, hoveredJunction]);

  const handleCanvasClick = (event: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    // Check if clicked on a junction
    let clickedJunction = null;
    junctions.forEach((junction) => {
      const pos = getJunctionPosition(junction.junctionId);
      const distance = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
      if (distance <= 15) {
        clickedJunction = junction.junctionId;
      }
    });

    if (clickedJunction) {
      setHoveredJunction(clickedJunction);
      return;
    }

    // Check if clicked on a connection
    let clickedConnection = null;
    connections.forEach((connection) => {
      const fromPos = getJunctionPosition(connection.fromJunction);
      const toPos = getJunctionPosition(connection.toJunction);

      // Check if click is near the line
      const distance = Math.abs(
        ((toPos.y - fromPos.y) * x - (toPos.x - fromPos.x) * y + toPos.x * fromPos.y - toPos.y * fromPos.x) /
        Math.sqrt((toPos.y - fromPos.y) ** 2 + (toPos.x - fromPos.x) ** 2)
      );

      if (distance <= 5) {
        clickedConnection = connection._id;
      }
    });

    setSelectedConnection(clickedConnection);
  };

  const selectedConnectionData = selectedConnection
    ? connections.find(c => c._id === selectedConnection)
    : null;

  const selectedTrafficData = selectedConnection
    ? realTimeData[selectedConnection]
    : null;

  return (
    <div className="relative">
      <canvas
        ref={canvasRef}
        width={600}
        height={400}
        className="border border-[#1e3a5f] rounded-lg bg-[#0a1628] cursor-pointer"
        onClick={handleCanvasClick}
        onMouseMove={(e) => {
          const canvas = canvasRef.current;
          if (!canvas) return;

          const rect = canvas.getBoundingClientRect();
          const x = e.clientX - rect.left;
          const y = e.clientY - rect.top;

          let hovered = null;
          junctions.forEach((junction) => {
            const pos = getJunctionPosition(junction.junctionId);
            const distance = Math.sqrt((x - pos.x) ** 2 + (y - pos.y) ** 2);
            if (distance <= 15) {
              hovered = junction.junctionId;
            }
          });
          setHoveredJunction(hovered);
        }}
        onMouseLeave={() => setHoveredJunction(null)}
      />

      {/* Legend */}
      <div className="absolute top-4 right-4 bg-[#0f2847] border border-[#1e3a5f] rounded-lg p-3">
        <h4 className="text-[#f0f4f8] font-semibold mb-2">Legend</h4>
        <div className="space-y-1 text-sm">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-[#0ea5e9] rounded-full"></div>
            <span className="text-[#94a3b8]">Active Junction</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-[#22c55e] rounded-full"></div>
            <span className="text-[#94a3b8]">Light Traffic</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-[#f97316] rounded-full"></div>
            <span className="text-[#94a3b8]">Moderate Traffic</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 bg-[#ef4444] rounded-full"></div>
            <span className="text-[#94a3b8]">Heavy Traffic</span>
          </div>
        </div>
      </div>

      {/* Connection Details Panel */}
      {selectedConnectionData && (
        <div className="absolute bottom-4 left-4 bg-[#0f2847] border border-[#1e3a5f] rounded-lg p-4 min-w-[300px]">
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-[#f0f4f8] font-semibold">Connection Details</h4>
            <button
              onClick={() => setSelectedConnection(null)}
              className="text-[#94a3b8] hover:text-[#f0f4f8]"
            >
              ✕
            </button>
          </div>

          <div className="space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">From:</span>
              <span className="text-[#f0f4f8]">
                {junctions.find(j => j.junctionId === selectedConnectionData.fromJunction)?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">To:</span>
              <span className="text-[#f0f4f8]">
                {junctions.find(j => j.junctionId === selectedConnectionData.toJunction)?.name}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">Distance:</span>
              <span className="text-[#f0f4f8]">{selectedConnectionData.distance} km</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">Road Type:</span>
              <span className="text-[#f0f4f8] capitalize">{selectedConnectionData.roadType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">Lanes:</span>
              <span className="text-[#f0f4f8]">{selectedConnectionData.lanes}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">Max Speed:</span>
              <span className="text-[#f0f4f8]">{selectedConnectionData.maxSpeed} km/h</span>
            </div>

            {selectedTrafficData && (
              <>
                <hr className="border-[#1e3a5f] my-2" />
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Vehicles:</span>
                  <span className="text-[#f0f4f8]">{selectedTrafficData.vehicleCount}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Avg Speed:</span>
                  <span className="text-[#f0f4f8]">{selectedTrafficData.avgSpeed} km/h</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Travel Time:</span>
                  <span className="text-[#f0f4f8]">{selectedTrafficData.avgTravelTime} min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#94a3b8]">Congestion:</span>
                  <span className={`font-semibold ${
                    selectedTrafficData.congestionLevel > 80 ? 'text-red-400' :
                    selectedTrafficData.congestionLevel > 50 ? 'text-orange-400' :
                    'text-green-400'
                  }`}>
                    {selectedTrafficData.congestionLevel}%
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Junction Hover Info */}
      {hoveredJunction && (
        <div className="absolute top-4 left-4 bg-[#0f2847] border border-[#1e3a5f] rounded-lg p-3">
          <div className="text-[#f0f4f8] font-semibold">
            {junctions.find(j => j.junctionId === hoveredJunction)?.name}
          </div>
          <div className="text-[#94a3b8] text-sm">
            ID: {hoveredJunction}
          </div>
        </div>
      )}
    </div>
  );
}