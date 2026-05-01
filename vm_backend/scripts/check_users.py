import asyncio
import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core import database

async def check():
    await database.connect_to_mongo()
    users = await database.db["users"].find().to_list(length=100)
    print(f"Total Users: {len(users)}")
    for u in users:
        print(f"Email: {u.get('email', 'N/A')} | Role: {u.get('role', 'N/A')} | Name: {u.get('name', 'N/A')}")
    await database.close_mongo_connection()

asyncio.run(check())
