import imaplib
import email
from email.header import decode_header
from email.message import EmailMessage
from typing import List, Dict, Any, Optional
from app.core.config import get_settings
from app.core.security import decrypt_token

settings = get_settings()

class EmailFetcher:
    def __init__(self, org_id: str, encrypted_token: str, provider: str):
        self.org_id = org_id
        self.token = decrypt_token(encrypted_token)
        self.provider = provider
    
    def connect_imap(self) -> imaplib.IMAP4_SSL:
        if self.provider == "gmail":
            host = "imap.gmail.com"
            user = self.token.split(":")[0] if ":" in self.token else self.token
            password = self.token.split(":")[1] if ":" in self.token else ""
        elif self.provider == "microsoft":
            host = "outlook.office365.com"
            user = self.token.split(":")[0] if ":" in self.token else self.token
            password = self.token.split(":")[1] if ":" in self.token else ""
        else:
            raise ValueError(f"Nieobsługiwany provider IMAP: {self.provider}")
        
        conn = imaplib.IMAP4_SSL(host)
        conn.login(user, password)
        conn.select("INBOX")
        return conn
    
    def fetch_unseen(self, limit: int = 50) -> List[Dict[str, Any]]:
        conn = self.connect_imap()
        try:
            status, messages = conn.search(None, "UNSEEN")
            if status != "OK":
                return []
            
            email_ids = messages[0].split()[-limit:]
            emails = []
            
            for eid in reversed(email_ids):
                status, msg_data = conn.fetch(eid, "(RFC822)")
                if status != "OK":
                    continue
                
                raw_email = msg_data[0][1]
                if not isinstance(raw_email, bytes):
                    continue
                    
                msg = email.message_from_bytes(raw_email)
                
                subject = self._decode_header(msg["Subject"])
                sender = self._decode_header(msg["From"])
                body = self._get_body(msg)
                
                emails.append({
                    "message_id": eid.decode(),
                    "sender": sender,
                    "subject": subject,
                    "body": body,
                    "received_at": msg["Date"]
                })
            
            return emails
        finally:
            conn.close()
            conn.logout()
    
    def _decode_header(self, header: Optional[str]) -> str:
        if not header:
            return ""
        decoded = decode_header(header)
        parts = []
        for part, enc in decoded:
            if isinstance(part, bytes):
                parts.append(part.decode(enc or "utf-8", errors="ignore"))
            else:
                parts.append(part)
        return " ".join(parts)
    
    def _get_body(self, msg) -> str:
        if msg.is_multipart():
            for part in msg.walk():
                if part.get_content_type() == "text/plain":
                    payload = part.get_payload(decode=True)
                    if payload:
                        return payload.decode(part.get_content_charset() or "utf-8", errors="ignore")
        else:
            payload = msg.get_payload(decode=True)
            if payload:
                return payload.decode(msg.get_content_charset() or "utf-8", errors="ignore")
        return ""

async def fetch_and_process_emails(org_id: str, db_session, ai_processor):
    """Główna funkcja worker'a: pobiera maile, przetwarza AI, zapisuje zadania."""
    from app.core.models import EmailConnection, ProcessedTask, TaskStatus
    import uuid
    
    conn = db_session.query(EmailConnection).filter_by(organization_id=org_id).first()
    if not conn or not conn.is_active:
        return {"processed": 0, "error": "Brak aktywnego połączenia email"}
    
    fetcher = EmailFetcher(str(org_id), conn.encrypted_token, conn.provider)
    
    try:
        emails = fetcher.fetch_unseen(limit=20)
    except Exception as e:
        conn.last_synced_at = None
        db_session.commit()
        return {"processed": 0, "error": str(e)}
    
    processed = 0
    for mail in emails:
        existing = db_session.query(ProcessedTask).filter(
            ProcessedTask.extracted_data["message_id"].astext == mail["message_id"]
        ).first()
        if existing:
            continue
        
        result = await ai_processor(mail["sender"], mail["subject"], mail["body"])
        result["message_id"] = mail["message_id"]
        
        task = ProcessedTask(
            id=uuid.uuid4(),
            organization_id=org_id,
            source_subject=mail["subject"],
            source_snippet=mail["body"][:500],
            extracted_data=result,
            status=TaskStatus.PENDING_APPROVAL,
            draft_reply=result.get("suggested_reply")
        )
        db_session.add(task)
        processed += 1
    
    from datetime import datetime, timezone
    conn.last_synced_at = datetime.now(timezone.utc)
    db_session.commit()
    
    return {"processed": processed, "emails_found": len(emails)}
