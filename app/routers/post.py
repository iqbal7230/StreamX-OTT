from pydantic import BaseModel
from sqlalchemy.orm import Session
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException
from app.database import get_db
from app.models import Post
from app.dependency.current_user import get_current_user

router =  APIRouter()
class Create_post(BaseModel):
    content: str
   
class Update_post(BaseModel):
    post_id : int
    content : str


@router.post("/create")
def create_post(post:Create_post, db: Session = Depends(get_db), user_id:int = Depends(get_current_user)):
    if not user_id:
        raise HTTPException(status_code=400, detail="user id is required")


    data = Post(user_id = user_id, content = post.content)

    db.add(data)
    db.commit()
   
    return {"message": "post created successfullyu",
            "post_id": {data.id}}
# delete post 
@router.delete("/detete")
def delete_post(id : int = Depends(get_current_user), db:Session = Depends(get_db)):
    row_exist = db.query(Post).filter(Post.id == id ).first()

    if not row_exist:
        raise HTTPException(status_code=400, detail="post not exist")
    
    db.delete(row_exist)
    db.commit()
    return {
        "message": f"post_id: {id} is deleted"
    }

#  get all posts
@router.get("/posts")
def get_all_post(db:Session = Depends(get_db)):
    posts = db.query(Post).all()
    return posts

# get all post by user id
@router.get("/user-post")
def all_post_by_userId(user_id : int = Depends(get_current_user) , db:Session = Depends(get_db)):
    posts = db.query(Post).filter(Post.user_id==user_id).all()
    if not posts: 
        raise HTTPException(status_code=400, detail="post not found")
    return posts

# edit post 
@router.put("/edit")
def edit_post(post : Update_post, db:Session = Depends(get_db)):
    posts = db.query(Post).filter(Post.id == post.post_id).first()

    if not posts: 
        raise HTTPException(status_code=400, detail="post not found")
    posts.content = post.content

    db.commit()
    return post




