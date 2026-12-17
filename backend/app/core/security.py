from cryptography.fernet import Fernet
from app.core.config import get_settings
import re
import html
import uuid
from email_validator import validate_email, EmailNotValidError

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

def sanitize_html(text: str) -> str:
    """
    Sanitize HTML input to prevent XSS.
    Removes dangerous tags and attributes while preserving safe formatting.
    """
    if not text:
        return ""
    
    # First, escape HTML entities
    text = html.escape(text)
    
    # For now, just return escaped text - safe for display
    return text

def validate_email_format(email: str) -> bool:
    """
    Validate email format using email-validator library.
    """
    try:
        validate_email(email)
        return True
    except EmailNotValidError:
        return False

def validate_password_strength(password: str) -> None:
    """
    Validate password strength.
    Raises ValueError if password doesn't meet requirements.
    """
    if len(password) < 12:
        raise ValueError('Hasło musi mieć co najmniej 12 znaków')
    if not re.search(r'[A-Z]', password):
        raise ValueError('Hasło musi zawierać co najmniej jedną wielką literę')
    if not re.search(r'[a-z]', password):
        raise ValueError('Hasło musi zawierać co najmniej jedną małą literę')
    if not re.search(r'\d', password):
        raise ValueError('Hasło musi zawierać co najmniej jedną cyfrę')
    if not re.search(r'[!@#$%^&*(),.?":{}|<>]', password):
        raise ValueError('Hasło musi zawierać co najmniej jeden znak specjalny')

def validate_file_upload(filename: str, content_type: str, max_size_mb: int = 10) -> None:
    """
    Validate file upload for security.
    """
    allowed_extensions = {'.pdf', '.png', '.jpg', '.jpeg', '.tiff', '.txt'}
    allowed_mime_types = {
        'application/pdf',
        'image/png',
        'image/jpeg',
        'image/tiff',
        'text/plain'
    }
    
    # Check extension
    ext = '.' + filename.split('.')[-1].lower() if '.' in filename else ''
    if ext not in allowed_extensions:
        raise ValueError(f'Niedozwolone rozszerzenie pliku. Dozwolone: {", ".join(allowed_extensions)}')
    
    # Check MIME type
    if content_type not in allowed_mime_types:
        raise ValueError(f'Niedozwolony typ pliku. Dozwolone typy: {", ".join(allowed_mime_types)}')

def sanitize_filename(filename: str) -> str:
    """
    Sanitize filename to prevent path traversal.
    """
    # Remove path components
    filename = filename.split('/')[-1].split('\\')[-1]
    
    # Remove dangerous characters
    filename = re.sub(r'[^\w\s\-\.\u0105\u0107\u0119\u0142\u0144\u00f3\u015b\u017a\u017c\u0104\u0106\u0118\u0141\u0143\u00d3\u015a\u0179\u017b]', '', filename)
    
    # Limit length
    if len(filename) > 255:
        name, ext = filename.rsplit('.', 1) if '.' in filename else (filename, '')
        filename = name[:255-len(ext)-1] + ('.' + ext if ext else '')
    
    return filename

def validate_pagination(page: int, per_page: int, max_per_page: int = 100) -> tuple:
    """
    Validate and normalize pagination parameters.
    Returns (page, per_page, offset).
    """
    page = max(page, 1)
    per_page = min(max(per_page, 1), 100)
    offset = (page - 1) * per_page
    return page, per_page, offset

def validate_uuid(value: str, field_name: str = "id") -> uuid.UUID:
    """
    Validate and convert string to UUID.
    """
    try:
        return uuid.UUID(value)
    except ValueError:
        raise ValueError(f"Nieprawidłowy format {field_name}")

def sanitize_user_input(text: str, max_length: int = 50000) -> str:
    """
    Sanitize user input text.
    """
    if not text:
        return ""
    
    # Truncate if too long
    if len(text) > max_length:
        text = text[:max_length]
    
    # Remove null bytes
    text = text.replace('\x00', '')
    
    # Normalize whitespace
    text = ' '.join(text.split())
    
    return text.strip()

