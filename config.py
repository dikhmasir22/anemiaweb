import os
from dotenv import load_dotenv

load_dotenv()

class Config:

    MONGO_URI = os.environ.get('MONGO_URI')
    DB_NAME = os.environ.get('DB_NAME')
    SECRET_KEY = os.environ.get('SECRET_KEY')
