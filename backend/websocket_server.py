"""
WebSocket Server - Real-Time Data Streaming
Subscribes to Redis Pub/Sub and forwards data to WebSocket clients
"""

import asyncio
import websockets
import redis.asyncio as redis
import logging

logging.basicConfig(level=logging.INFO)

async def redis_listener(websocket, path):
    """
    Handles a new client connection. Subscribes to the Redis channel
    associated with the job_id from the URL path.

    Args:
        websocket: WebSocket connection object
        path: URL path (e.g., /ws/jobs/<job_id>)
    """
    try:
        # Extract job_id from path
        job_id = path.split('/')[-1]

        if not job_id:
            logging.warning("Client connected with no job_id.")
            await websocket.close()
            return

        channel_name = f"job:{job_id}"
        logging.info(f"Client connected for job_id: {job_id}")

        # Connect to Redis Pub/Sub
        r = await redis.Redis(decode_responses=False)

        async with r.pubsub() as pubsub:
            # Subscribe to the job's Redis channel
            await pubsub.subscribe(channel_name)

            # Listen for messages and forward to client
            async for message in pubsub.listen():
                if message['type'] == 'message':
                    data = message['data']

                    # Check for completion or error signals
                    if data == b'__COMPLETE__':
                        await websocket.send('{"status": "complete"}')
                        break
                    elif data.startswith(b'__ERROR__:'):
                        error_msg = data.decode('utf-8')
                        await websocket.send(f'{{"status": "error", "message": "{error_msg}"}}')
                        break
                    else:
                        # Stream binary data over WebSocket
                        await websocket.send(data)

    except websockets.exceptions.ConnectionClosed:
        logging.info(f"Client disconnected from job_id: {job_id}")

    except Exception as e:
        logging.error(f"Error in websocket handler: {e}")

    finally:
        if 'pubsub' in locals():
            await pubsub.unsubscribe(channel_name)

async def main():
    """
    Run the WebSocket server on port 8001, as proxied by Nginx
    """
    logging.info("Starting WebSocket server on localhost:8001")

    async with websockets.serve(redis_listener, "localhost", 8001):
        await asyncio.Future()  # Run forever

if __name__ == "__main__":
    asyncio.run(main())
