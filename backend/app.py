"""
Flask Application - API Server
Handles file uploads and job submission to Celery queue
"""

from flask import Flask, request, jsonify
from celery_app import app as celery_app
import tasks  # Import the module where tasks are defined
import os
import shlex
import subprocess

app = Flask(__name__)

# Configuration
UPLOAD_FOLDER = '/opt/sdr-app/uploads'
USDR_TOOL_TIMEOUT = int(os.environ.get('USDR_TOOL_TIMEOUT', '600'))
os.makedirs(UPLOAD_FOLDER, exist_ok=True)


def _build_usdr_command(payload):
    """Translate the request payload into the usdr-dm-create CLI invocation."""

    cmd = [
        'usdr-dm-create',
        '--input',
        payload['input_path'],
        '--output',
        payload['output_path']
    ]

    band_plan = payload.get('band_plan')
    if band_plan and band_plan.lower() != 'auto':
        cmd.extend(['--band-plan', band_plan])

    for extra in payload.get('extra_flags', []):
        if extra:
            cmd.append(extra)

    return cmd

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
    job = celery_app.AsyncResult(job_id)

    response = {
        "job_id": job_id,
        "state": job.state,
        "result": job.result if job.state == 'SUCCESS' else None,
        "info": job.info if job.state == 'PROGRESS' else None
    }

    return jsonify(response)


@app.route('/api/sdr/record', methods=['POST'])
def start_sdr_recording():
    """Accept recording parameters and offload to Celery."""

    payload = request.get_json(silent=True) or {}

    sample_rate = payload.get('sample_rate')
    duration_blocks = payload.get('duration_blocks')

    errors = []
    if sample_rate in (None, ''):
        errors.append('sample_rate')
    if duration_blocks in (None, ''):
        errors.append('duration_blocks')

    if errors:
        return jsonify({
            "error": f"Missing required fields: {', '.join(errors)}"
        }), 400

    try:
        duration_blocks = int(duration_blocks)
    except (TypeError, ValueError):
        return jsonify({"error": "duration_blocks must be an integer"}), 400

    filename = payload.get('filename', 'sdr_recording')
    device_params = payload.get('device_params')

    job = tasks.record_sdr_signal.delay(
        sample_rate=str(sample_rate),
        duration_blocks=duration_blocks,
        rx_filename_base=filename,
        device_params=device_params
    )

    return jsonify({
        "job_id": job.id,
        "status": "submitted",
        "status_url": f"/api/jobs/{job.id}"
    }), 202


@app.route('/api/tools/usdr-dm-create', methods=['POST'])
def run_usdr_dm_create():
    """Run the usdr-dm-create CLI via a thin HTTP adapter."""

    payload = request.get_json(force=True, silent=True) or {}
    missing = [field for field in ('input_path', 'output_path') if not payload.get(field)]

    if missing:
        return jsonify({
            "error": f"Missing required fields: {', '.join(missing)}"
        }), 400

    command = _build_usdr_command(payload)
    command_string = ' '.join(shlex.quote(part) for part in command)

    try:
        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=USDR_TOOL_TIMEOUT,
            check=False
        )
    except FileNotFoundError:
        return jsonify({
            "error": "usdr-dm-create is not installed or not in PATH",
            "command": command_string
        }), 500
    except subprocess.TimeoutExpired:
        return jsonify({
            "error": "usdr-dm-create timed out",
            "command": command_string,
            "timeout_seconds": USDR_TOOL_TIMEOUT
        }), 504

    status = 'success' if result.returncode == 0 else 'error'

    return jsonify({
        "status": status,
        "command": command_string,
        "returncode": result.returncode,
        "stdout": result.stdout,
        "stderr": result.stderr
    }), (200 if status == 'success' else 500)

if __name__ == '__main__':
    # Note: In production, this should be run with Gunicorn
    app.run(debug=False)
