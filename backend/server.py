from fastapi import FastAPI, APIRouter, HTTPException, Depends, File, UploadFile, Form
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import jwt
from passlib.context import CryptContext
import shutil

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT and password hashing setup
SECRET_KEY = os.environ.get('JWT_SECRET_KEY', 'your-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()

# Create uploads directory
UPLOAD_DIR = ROOT_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# Create the main app
app = FastAPI()

# Mount static files for uploaded images
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Pydantic Models
class Admin(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    password_hash: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class AdminCreate(BaseModel):
    username: str
    password: str

class AdminLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class Category(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    description: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class CategoryCreate(BaseModel):
    name: str
    description: Optional[str] = None

class Venue(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    address: str
    capacity: int
    created_at: datetime = Field(default_factory=datetime.utcnow)

class VenueCreate(BaseModel):
    name: str
    address: str
    capacity: int

class Event(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    description: str
    category_id: str
    venue_id: str
    date: datetime
    time: str
    ticket_price: float
    capacity: int
    tickets_sold: int = 0
    poster_url: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class EventCreate(BaseModel):
    title: str
    description: str
    category_id: str
    venue_id: str
    date: datetime
    time: str
    ticket_price: float
    capacity: int

class EventResponse(BaseModel):
    id: str
    title: str
    description: str
    category_id: str
    category_name: str
    venue_id: str
    venue_name: str
    venue_address: str
    date: datetime
    time: str
    ticket_price: float
    capacity: int
    tickets_sold: int
    tickets_available: int
    poster_url: Optional[str] = None
    created_at: datetime

class DashboardStats(BaseModel):
    total_events: int
    total_tickets_available: int
    total_tickets_sold: int
    upcoming_events: List[EventResponse]

# Helper functions
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_admin(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    except jwt.PyJWTError:
        raise HTTPException(status_code=401, detail="Invalid authentication credentials")
    
    admin = await db.admins.find_one({"username": username})
    if admin is None:
        raise HTTPException(status_code=401, detail="Admin not found")
    return admin

# Initialize default admin
async def create_default_admin():
    existing_admin = await db.admins.find_one({"username": "admin"})
    if not existing_admin:
        admin_data = {
            "id": str(uuid.uuid4()),
            "username": "admin",
            "password_hash": get_password_hash("admin123"),
            "created_at": datetime.utcnow()
        }
        await db.admins.insert_one(admin_data)
        print("Default admin created: username=admin, password=admin123")

# Authentication routes
@api_router.post("/auth/login", response_model=Token)
async def login(admin_login: AdminLogin):
    admin = await db.admins.find_one({"username": admin_login.username})
    if not admin or not verify_password(admin_login.password, admin["password_hash"]):
        raise HTTPException(status_code=401, detail="Incorrect username or password")
    
    access_token = create_access_token(data={"sub": admin["username"]})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/register", response_model=Admin)
async def register(admin_create: AdminCreate, current_admin: dict = Depends(get_current_admin)):
    existing_admin = await db.admins.find_one({"username": admin_create.username})
    if existing_admin:
        raise HTTPException(status_code=400, detail="Username already registered")
    
    admin_data = {
        "id": str(uuid.uuid4()),
        "username": admin_create.username,
        "password_hash": get_password_hash(admin_create.password),
        "created_at": datetime.utcnow()
    }
    await db.admins.insert_one(admin_data)
    return Admin(**admin_data)

# Category routes
@api_router.post("/categories", response_model=Category)
async def create_category(category: CategoryCreate, current_admin: dict = Depends(get_current_admin)):
    category_data = category.dict()
    category_obj = Category(**category_data)
    await db.categories.insert_one(category_obj.dict())
    return category_obj

@api_router.get("/categories", response_model=List[Category])
async def get_categories():
    categories = await db.categories.find().to_list(1000)
    return [Category(**category) for category in categories]

@api_router.put("/categories/{category_id}", response_model=Category)
async def update_category(category_id: str, category: CategoryCreate, current_admin: dict = Depends(get_current_admin)):
    updated_category = await db.categories.find_one_and_update(
        {"id": category_id},
        {"$set": category.dict()},
        return_document=True
    )
    if not updated_category:
        raise HTTPException(status_code=404, detail="Category not found")
    return Category(**updated_category)

@api_router.delete("/categories/{category_id}")
async def delete_category(category_id: str, current_admin: dict = Depends(get_current_admin)):
    result = await db.categories.delete_one({"id": category_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Category not found")
    return {"message": "Category deleted successfully"}

# Venue routes
@api_router.post("/venues", response_model=Venue)
async def create_venue(venue: VenueCreate, current_admin: dict = Depends(get_current_admin)):
    venue_data = venue.dict()
    venue_obj = Venue(**venue_data)
    await db.venues.insert_one(venue_obj.dict())
    return venue_obj

@api_router.get("/venues", response_model=List[Venue])
async def get_venues():
    venues = await db.venues.find().to_list(1000)
    return [Venue(**venue) for venue in venues]

@api_router.put("/venues/{venue_id}", response_model=Venue)
async def update_venue(venue_id: str, venue: VenueCreate, current_admin: dict = Depends(get_current_admin)):
    updated_venue = await db.venues.find_one_and_update(
        {"id": venue_id},
        {"$set": venue.dict()},
        return_document=True
    )
    if not updated_venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    return Venue(**updated_venue)

@api_router.delete("/venues/{venue_id}")
async def delete_venue(venue_id: str, current_admin: dict = Depends(get_current_admin)):
    result = await db.venues.delete_one({"id": venue_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Venue not found")
    return {"message": "Venue deleted successfully"}

# Event routes
@api_router.post("/events", response_model=Event)
async def create_event(event: EventCreate, current_admin: dict = Depends(get_current_admin)):
    # Verify category and venue exist
    category = await db.categories.find_one({"id": event.category_id})
    venue = await db.venues.find_one({"id": event.venue_id})
    
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    
    event_data = event.dict()
    event_obj = Event(**event_data)
    await db.events.insert_one(event_obj.dict())
    return event_obj

@api_router.post("/events/{event_id}/upload-poster")
async def upload_event_poster(
    event_id: str,
    file: UploadFile = File(...),
    current_admin: dict = Depends(get_current_admin)
):
    # Check if event exists
    event = await db.events.find_one({"id": event_id})
    if not event:
        raise HTTPException(status_code=404, detail="Event not found")
    
    # Save uploaded file
    file_extension = file.filename.split('.')[-1]
    filename = f"{event_id}.{file_extension}"
    file_path = UPLOAD_DIR / filename
    
    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    
    # Update event with poster URL
    poster_url = f"/uploads/{filename}"
    await db.events.update_one(
        {"id": event_id},
        {"$set": {"poster_url": poster_url}}
    )
    
    return {"message": "Poster uploaded successfully", "poster_url": poster_url}

@api_router.get("/events", response_model=List[EventResponse])
async def get_events():
    events = await db.events.find().to_list(1000)
    event_responses = []
    
    for event in events:
        # Get category and venue details
        category = await db.categories.find_one({"id": event["category_id"]})
        venue = await db.venues.find_one({"id": event["venue_id"]})
        
        event_response = EventResponse(
            id=event["id"],
            title=event["title"],
            description=event["description"],
            category_id=event["category_id"],
            category_name=category["name"] if category else "Unknown",
            venue_id=event["venue_id"],
            venue_name=venue["name"] if venue else "Unknown",
            venue_address=venue["address"] if venue else "Unknown",
            date=event["date"],
            time=event["time"],
            ticket_price=event["ticket_price"],
            capacity=event["capacity"],
            tickets_sold=event.get("tickets_sold", 0),
            tickets_available=event["capacity"] - event.get("tickets_sold", 0),
            poster_url=event.get("poster_url"),
            created_at=event["created_at"]
        )
        event_responses.append(event_response)
    
    return event_responses

@api_router.put("/events/{event_id}", response_model=Event)
async def update_event(event_id: str, event: EventCreate, current_admin: dict = Depends(get_current_admin)):
    # Verify category and venue exist
    category = await db.categories.find_one({"id": event.category_id})
    venue = await db.venues.find_one({"id": event.venue_id})
    
    if not category:
        raise HTTPException(status_code=404, detail="Category not found")
    if not venue:
        raise HTTPException(status_code=404, detail="Venue not found")
    
    updated_event = await db.events.find_one_and_update(
        {"id": event_id},
        {"$set": event.dict()},
        return_document=True
    )
    if not updated_event:
        raise HTTPException(status_code=404, detail="Event not found")
    return Event(**updated_event)

@api_router.delete("/events/{event_id}")
async def delete_event(event_id: str, current_admin: dict = Depends(get_current_admin)):
    result = await db.events.delete_one({"id": event_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Event not found")
    return {"message": "Event deleted successfully"}

# Dashboard route
@api_router.get("/dashboard", response_model=DashboardStats)
async def get_dashboard_stats(current_admin: dict = Depends(get_current_admin)):
    # Get all events
    events = await db.events.find().to_list(1000)
    
    total_events = len(events)
    total_tickets_available = sum(event["capacity"] for event in events)
    total_tickets_sold = sum(event.get("tickets_sold", 0) for event in events)
    
    # Get upcoming events (next 30 days)
    current_date = datetime.utcnow()
    upcoming_events = []
    
    for event in events:
        if event["date"] >= current_date:
            # Get category and venue details
            category = await db.categories.find_one({"id": event["category_id"]})
            venue = await db.venues.find_one({"id": event["venue_id"]})
            
            event_response = EventResponse(
                id=event["id"],
                title=event["title"],
                description=event["description"],
                category_id=event["category_id"],
                category_name=category["name"] if category else "Unknown",
                venue_id=event["venue_id"],
                venue_name=venue["name"] if venue else "Unknown",
                venue_address=venue["address"] if venue else "Unknown",
                date=event["date"],
                time=event["time"],
                ticket_price=event["ticket_price"],
                capacity=event["capacity"],
                tickets_sold=event.get("tickets_sold", 0),
                tickets_available=event["capacity"] - event.get("tickets_sold", 0),
                poster_url=event.get("poster_url"),
                created_at=event["created_at"]
            )
            upcoming_events.append(event_response)
    
    # Sort upcoming events by date
    upcoming_events.sort(key=lambda x: x.date)
    
    return DashboardStats(
        total_events=total_events,
        total_tickets_available=total_tickets_available,
        total_tickets_sold=total_tickets_sold,
        upcoming_events=upcoming_events
    )

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    await create_default_admin()

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()