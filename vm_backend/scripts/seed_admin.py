import asyncio
import sys
import os
from datetime import datetime
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core import database
from app.core.security import get_password_hash

async def seed():
    await database.connect_to_mongo()
    
    # Check if admin already exists to prevent duplicate
    existing = await database.db["users"].find_one({"email": "admin@example.com"})
    if existing:
        print("Admin user already exists.")
        await database.close_mongo_connection()
        return

    hashed_pw = get_password_hash("admin123")
    user_doc = {
        "name": "Super Admin",
        "email": "admin@example.com",
        "password": hashed_pw,
        "role": "admin", # Using 'admin' as it matches the frontend's fallback
        "is_active": True,
        "permissions": ["can_edit_vendor", "can_edit_documents", "can_approve_reject"],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await database.db["users"].insert_one(user_doc)
    print("SUCCESS: Default admin user created.")
    print("  Email: admin@example.com")
    print("  Password: admin123")
    
    await database.close_mongo_connection()

asyncio.run(seed())
