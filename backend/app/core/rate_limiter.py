import time
import asyncio
from typing import Dict, Tuple
from collections import defaultdict
from threading import Lock

class InMemoryRateLimiter:
    def __init__(self):
        self._buckets: Dict[str, Tuple[float, int]] = {}
        self._lock = Lock()
    
    def check_rate_limit(self, key: str, limit: int, window: int) -> bool:
        """
        Check if request is within rate limit.
        Returns True if allowed, False if rate limited.
        """
        now = time.time()
        with self._lock:
            if key not in self._buckets:
                self._buckets[key] = (now, 1)
                return True
            
            window_start, count = self._buckets[key]
            
            # Reset if window expired
            if now - window_start >= window:
                self._buckets[key] = (now, 1)
                return True
            
            if count >= limit:
                return False
            
            self._buckets[key] = (window_start, count + 1)
            return True
    
    def cleanup_expired(self, max_age: int = 3600):
        """Clean up old buckets to prevent memory leak."""
        now = time.time()
        with self._lock:
            expired_keys = [
                key for key, (start, _) in self._buckets.items()
                if now - start > max_age
            ]
            for key in expired_keys:
                del self._buckets[key]

# Global instance
_rate_limiter = InMemoryRateLimiter()

async def rate_limit_check(key: str, limit: int, window: int) -> bool:
    """Check rate limit for a key."""
    return _rate_limiter.check_rate_limit(key, limit, window)

def rate_limit(key: str, limit: int, window: int):
    """Decorator for rate limiting endpoints."""
    def decorator(func):
        async def wrapper(*args, **kwargs):
            # Extract request from args/kwargs
            request = None
            for arg in args:
                if hasattr(arg, 'client'):
                    request = arg
                    break
            for val in kwargs.values():
                if hasattr(val, 'client'):
                    request = val
                    break
            
            if request:
                client_ip = request.client.host if request.client else "unknown"
                key_full = f"{key}:{client_ip}"
                allowed = await rate_limit_check(key_full, limit, window)
                if not allowed:
                    from fastapi import HTTPException
                    raise HTTPException(status_code=429, detail="Przekroczono limit zapytań")
            return await func(*args, **kwargs)
        return wrapper
    return decorator
