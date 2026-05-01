from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
import jwt
from jwt.exceptions import InvalidTokenError
from pydantic import ValidationError
from app.core.config import settings
from app.schemas.token import TokenData
from app.schemas.user import UserResponse
from app.core import database

# We expect the frontend to send the token in the Authorization header as a Bearer token
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

async def get_current_user(token: str = Depends(oauth2_scheme)) -> UserResponse:
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
        token_data = TokenData(email=email, role=payload.get("role"))
    except (InvalidTokenError, ValidationError):
        raise credentials_exception
        
    user = await database.db["users"].find_one({"email": token_data.email})
    if user is None:
        raise credentials_exception
        
    user["_id"] = str(user["_id"])
    return UserResponse(**user)

async def get_current_active_user(current_user: UserResponse = Depends(get_current_user)) -> UserResponse:
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user

def RoleChecker(allowed_roles: list[str]):
    def role_checker(current_user: UserResponse = Depends(get_current_active_user)):
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Operation not permitted"
            )
        return current_user
    return role_checker

def PermissionChecker(required_permission: str):
    """
    Super Admin always passes. Other roles must have the explicit permission
    in their permissions list (granted by Super Admin).
    """
    def permission_checker(current_user: UserResponse = Depends(get_current_active_user)):
        if current_user.role in ["super_admin", "admin"]:
            return current_user  # Super Admin bypasses all checks
        if required_permission not in (current_user.permissions or []):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"You do not have permission: {required_permission}"
            )
        return current_user
    return permission_checker

