import asyncio
from datetime import datetime
import sys
import os

# Add project root to PYTHONPATH
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.core import database
from app.core.security import get_password_hash

async def seed_users():
    await database.connect_to_mongo()
    
    users_collection = database.db["users"]
    
    # Check if users already exist
    count = await users_collection.count_documents({})
    if count > 0:
        print(f"Database already contains {count} users. Refusing to seed.")
        await database.close_mongo_connection()
        return

    admin_user = {
        "name": "Super Admin",
        "email": "vendormanagementadmin@zipaworld.com",
        "password": get_password_hash("admin123"), # Hardcoded strictly for seeding
        "role": "admin",
        "is_active": True,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    finance_user = {
        "name": "Finance Reviewer",
        "email": "financevendormanagement.local",
        "password": get_password_hash("finance123"),
        "role": "finance_exec",
        "is_active": True,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await users_collection.insert_many([admin_user, finance_user])
    print("Successfully seeded users:")
    print("- vendormanagementadmin@zipaworld.com / admin123 (admin)")
    print("- finance@vendormanagement.local / finance123 (finance_exec)")
    
    await database.close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(seed_users())
