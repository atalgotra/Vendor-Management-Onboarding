from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from app.core.database import connect_to_mongo, close_mongo_connection, init_indexes
from app.routes import vendor, auth, config, finance, superadmin

@asynccontextmanager
async def lifespan(app: FastAPI):
    await connect_to_mongo()
    await init_indexes()
    yield
    await close_mongo_connection()

app = FastAPI(title="Vendor Management API", lifespan=lifespan)

# Setup CORS
origins = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router, prefix="/api/auth", tags=["auth"])
app.include_router(config.router, prefix="/api/form", tags=["config"])
app.include_router(vendor.router, prefix="/api/vendors", tags=["vendors"])
app.include_router(finance.router, prefix="/api/finance", tags=["finance"])
app.include_router(superadmin.router, prefix="/api/superadmin", tags=["superadmin"])

@app.get("/")
async def root():
    return {"message": "Vendor Management API is running"}
