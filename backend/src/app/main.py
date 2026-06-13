import uvicorn
from fastapi import FastAPI

app = FastAPI()

def start():
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)


@app.get("/")
def read_root():
    return {"Hello": "World"}


@app.get("/items/{item_id}")
def read_item(item_id: int, q: str | None = None):
    return {"item_id": item_id, "q": q}