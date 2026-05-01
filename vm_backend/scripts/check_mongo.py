import asyncio
import sys
import os
import json

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
from app.core import database

async def check():
    await database.connect_to_mongo()
    config = await database.db["form_config"].find_one({"is_active": True})
    for section in config["sections"]:
        if section["section"] == "Tax Information":
            for f in section["fields"]:
                print(f["name"], f.get("depends_on"))
    await database.close_mongo_connection()

if __name__ == "__main__":
    asyncio.run(check())
