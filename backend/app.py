"""
Flask Application - API Server
Handles file uploads and job submission to Celery queue
"""

from flask import Flask, request, jsonify
from celery_app import app as celery_app
import tasks  # Import the module where tasks are defined
import os

app = Flask(__name__)

# Configuration
UPLOAD_FOLDER = '/opt/sdr-app/uploads'
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({"status": "healthy", "service": "Devolution SDR API"}), 200

@app.route('/api/jobs', methods=['POST'])
def submit_job():
    """
    Handles file upload, saves the file, and offloads the processing
    task to the Celery queue.
    """
    if 'file' not in request.files:
        return jsonify({"error": "No file part"}), 400

    file = request.files['file']

    if file.filename == '':
        return jsonify({"error": "No selected file"}), 400

    # Save the uploaded file
    filepath = os.path.join(UPLOAD_FOLDER, file.filename)
    file.save(filepath)

    # Offload the compute-heavy task to Celery
    # This .delay() call is non-blocking and returns instantly
    job = tasks.process_sdr_file.delay(filepath)

    # Instantly return a task ID to the client
    return jsonify({
        "job_id": job.id,
        "status": "submitted",
        "message": "Job submitted for processing"
    }), 202

@app.route('/api/jobs/<job_id>', methods=['GET'])
def get_job_status(job_id):
    """
    Allows the client to poll for the status of a job by
    querying the Celery result backend (Redis).
    """
    job = tasks.process_sdr_file.AsyncResult(job_id)

    response = {
        "job_id": job_id,
        "state": job.state,
        "result": job.result if job.state == 'SUCCESS' else None,
        "info": job.info if job.state == 'PROGRESS' else None
    }

    return jsonify(response)

if __name__ == '__main__':
    # Note: In production, this should be run with Gunicorn
    app.run(debug=False)
