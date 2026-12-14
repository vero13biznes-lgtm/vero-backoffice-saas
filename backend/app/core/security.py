from cryptography.fernet import Fernet
from app.core.config import get_settings

settings = get_settings()

# Fernet requires 32 url-safe base64-encoded bytes
key = settings.ENCRYPTION_KEY.encode()
if len(key) != 32:
    key = key.ljust(32, b'0')[:32]
import base64
fernet_key = base64.urlsafe_b64encode(key)
cipher = Fernet(fernet_key)

def encrypt_token(token: str) -> str:
    """Szyfruje token OAuth/IMAP przed zapisaniem w bazie."""
    return cipher.encrypt(token.encode()).decode()

def decrypt_token(encrypted_token: str) -> str:
    """Odszyfrowuje token przy pobieraniu z bazy."""
    return cipher.decrypt(encrypted_token.encode()).decode()
