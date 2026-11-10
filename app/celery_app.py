from celery import Celery

from app.config import setting

celery_app = Celery(
    "ott",
    broker=setting.CELERY_BROKER_URL,
    backend=setting.CELERY_RESULT_BACKEND,
    include=["app.tasks"],
)
celery_app.conf.task_serializer = "json"
celery_app.conf.accept_content = ["json"]
celery_app.conf.result_serializer = "json"
celery_app.conf.task_track_started = True
