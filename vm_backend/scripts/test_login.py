import asyncio
import httpx

async def test_login():
    async with httpx.AsyncClient(base_url="http://127.0.0.1:8000/api") as client:
        # FastAPI OAuth2PasswordRequestForm expects form-encoded data
        data = {
            "username": "admin@example.com",
            "password": "admin123"
        }
        response = await client.post("/auth/login", data=data)
        print(f"Status: {response.status_code}")
        print(f"Content: {response.text}")

if __name__ == "__main__":
    asyncio.run(test_login())
