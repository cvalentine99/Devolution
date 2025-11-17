"""
Celery Application Configuration
Configures Celery with Redis as both broker and result backend
"""

from celery import Celery

# Use Redis as both the message broker and the result backend
app = Celery('tasks',
             broker='redis://localhost:6379/0',
             backend='redis://localhost:6379/0')

# Configure serialization
app.conf.update(
    task_serializer='json',
    result_serializer='json',
    accept_content=['json'],
    timezone='UTC',
    enable_utc=True,
)

# Import the tasks module so Celery can find them
app.autodiscover_tasks(['tasks'])

if __name__ == '__main__':
    app.start()
