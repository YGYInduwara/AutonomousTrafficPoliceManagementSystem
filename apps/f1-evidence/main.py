import os, uuid, hashlib, datetime
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from pydantic import BaseModel
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker

app = FastAPI(title="F1 Evidence")
engine = create_engine(os.environ["MSSQL_URL"], pool_pre_ping=True)
Session = sessionmaker(bind=engine)
STORE = os.getenv("EVIDENCE_STORAGE", "/data/evidence")
os.makedirs(STORE, exist_ok=True)

class EvidenceOut(BaseModel):
    evidenceId: str
    sha256: str
    blobRef: str
    txHash: str | None = None
    chainId: int | None = None

@app.get("/health")
def health(): return {"ok": True}

@app.post("/evidence", response_model=EvidenceOut)
async def create_evidence(
    file: UploadFile = File(...),
    caseId: str | None = Form(None),
    createdBy: str = Form(...),   # user id
):
    data = await file.read()
    sha = hashlib.sha256(data).hexdigest()
    blob_ref = f"{uuid.uuid4()}_{file.filename}"
    path = os.path.join(STORE, blob_ref)
    with open(path, "wb") as f:
        f.write(data)

    ev_id = str(uuid.uuid4())
    with engine.begin() as conn:
        # idempotency: if sha exists, return existing row
        row = conn.execute(
            text("SELECT id, blob_ref, tx_hash, chain_id FROM EVIDENCE WHERE sha256=:s"),
            {"s": sha}
        ).fetchone()
        if row:
            return EvidenceOut(
                evidenceId=row.id, sha256=sha, blobRef=row.blob_ref,
                txHash=row.tx_hash, chainId=row.chain_id
            )

        conn.execute(text("""
            INSERT INTO EVIDENCE (id, case_id, sha256, blob_ref, tx_hash, chain_id, created_by)
            VALUES (:id, :case, :sha, :ref, NULL, NULL, :who)
        """), {"id": ev_id, "case": caseId, "sha": sha, "ref": blob_ref, "who": createdBy})

    return EvidenceOut(evidenceId=ev_id, sha256=sha, blobRef=blob_ref, txHash=None, chainId=None)
