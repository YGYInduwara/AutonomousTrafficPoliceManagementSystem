import os, httpx
from fastapi import FastAPI, UploadFile, File, Form, Request
from fastapi.middleware.cors import CORSMiddleware

F1_URL = f"http://f1-evidence:{os.getenv('F1_PORT','8011')}"

app = FastAPI(title="API Gateway")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

@app.get("/health") 
def health(): return {"ok": True}

@app.post("/api/evidence")
async def proxy_evidence(file: UploadFile = File(...), caseId: str | None = Form(None), createdBy: str = Form(...)):
    # stream file to F1
    data = await file.read()
    async with httpx.AsyncClient() as client:
        resp = await client.post(f"{F1_URL}/evidence",
            files={"file": (file.filename, data, file.content_type)},
            data={"caseId": caseId or "", "createdBy": createdBy})
    return resp.json()
