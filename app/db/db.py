from pymongo import MongoClient
from config import Config

# client = MongoClient('mongodb://localhost:27017/')
# client = MongoClient('mongodb+srv://dava:123@cluster0.67ahwvv.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0')
client = MongoClient(Config.MONGO_URI)
db = client[Config.DB_NAME]
# db = client['anemia_db']