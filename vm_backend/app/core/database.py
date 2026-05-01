from motor.motor_asyncio import AsyncIOMotorClient
import pymongo
from app.core.config import settings

client = None
db = None

async def connect_to_mongo():
    global client, db
    client = AsyncIOMotorClient(settings.MONGO_URI)
    db = client[settings.DB_NAME]
    print(f"Connected to MongoDB: {settings.DB_NAME}")

async def init_indexes():
    """
    Creates indexes ensuring scalability and uniqueness constraints
    """
    if db is None:
        return
        
    vendors_col = db["vendors"]
    
    # Drop existing unique indexes to allow updating with sparse=True during dev
    try:
        await vendors_col.drop_index("tax_info.pan_number_1")
        await vendors_col.drop_index("bank_details.account_number_1")
    except Exception:
        pass # Ignore if not exists
    
    # Unique Constraints (Must be sparse to allow empty drafts to coexist)
    await vendors_col.create_index([("tax_info.pan_number", pymongo.ASCENDING)], unique=True, sparse=True)
    await vendors_col.create_index([("tax_info.gstin", pymongo.ASCENDING)], unique=True, sparse=True)
    await vendors_col.create_index([("bank_details.account_number", pymongo.ASCENDING)], unique=True, sparse=True)
    await vendors_col.create_index([("tax_info.msme_number", pymongo.ASCENDING)], unique=True, sparse=True)
    
    # Query Acceleration Indexes
    await vendors_col.create_index([("status", pymongo.ASCENDING)])
    await vendors_col.create_index([("created_at", pymongo.DESCENDING)])
    
    print("MongoDB indexes verified.")

async def close_mongo_connection():
    global client
    if client:
        client.close()
        print("MongoDB connection closed")
