# QueueCTL - CLI Job Queue System
  A CLI-based background job queue system built using Node.js, that manages background jobs, retries failed ones with exponential backoff, maintains a Dead Letter Queue (DLQ), and supports multiple workers.

# Features
  Enqueue and manage background jobs
  
  Run multiple worker processes in parallel
  
  Retry failed jobs automatically with exponential backoff
  
  Dead Letter Queue (DLQ) for permanently failed jobs
  
  Persistent job storage across restarts (using JSON files)
  
  Configurable retry & backoff parameters
  
  Graceful worker shutdown
  
  Simple and intuitive CLI interface

# Tech Stack
  
  Language: Node.js (v18+)
  
  File System: JSON files for persistence
  
  Libraries: child_process, fs, yargs for CLI handling

# Architecture Overview
  Job Lifecycle

 | State        | Description                         |
| ------------ | ----------------------------------- |
| `pending`    | Waiting to be picked up by a worker |
| `processing` | Being executed by a worker          |
| `completed`  | Successfully executed               |
| `failed`     | Failed but retryable                |
| `dead`       | Moved to DLQ after max retries      |

  ## Flow Diagram
  Enqueue Job → Pending Queue → Worker → Execute Command
  
       ↓ (Fail)
  
   Retry with Backoff (base^attempts)
  
       ↓ (Exceed Max Retries)
  
         Dead Letter Queue (DLQ)

  CLI Commands
  
  | Category      | Command Example                                        | Description                                 |
| ------------- | ------------------------------------------------------ | ------------------------------------------- |
| **Enqueue**   |`queuectl enqueue '{"id":"job1","command":"sleep 2"}'`| Add a new job to the queue 
| **Workers**   | `queuectl worker start --count 3`                      | Start 3 workers 
|               | `queuectl worker stop`                                 | Stop workers gracefully 
| **Status**    | `queuectl status`                 | Show summary of job states & active workers |=
| **List Jobs** | `queuectl list --state pending`                        | List jobs by state
| **DLQ**       | `queuectl dlq list` / `queuectl dlq retry job1`        | View or retry DLQ jobs
| **Config**    | `queuectl config set max-retries 3`   | Update retry and backoff settings 


 ## Retry & Backoff Logic
 ### Failed jobs are retried with exponential backoff:
 
 delay = base ^ attempts   (e.g. base=2)

 Example:

Attempt 1 → wait 2s

Attempt 2 → wait 4s

Attempt 3 → wait 8s

After exceeding max_retries, the job moves to the DLQ.


  File Structure
  
  📂 queuectl/
 
 ┣ 📜 index.js              # CLI entry point
 
 ┣ 📜 jobsHandler.js         # Job enqueue,Worker logic, retry, DLQ logic
 
 ┣ 📜 stop.json           # Stores max_retries, stop & running status 
 
 ┣ 📜 job.json             # Persistent job storage
 
 ┣ 📜 deadJob.json          # Dead Letter Queue
 
 ┗ 📜 README.md

# Setup Instructions
  1. Clone Repository
  
  git clone https://github.com/divyaprakash765/queuectl.git
  
  cd queuectl

  2. Install Dependencies
  npm install
  npm link

  3. Run CLI commands
  
  node index.js enqueue '{"id":"job1","command":"sleep 2"}'
  
  node index.js worker start --count 2
  
  node index.js status

# Testing Instructions
  1. Enqueue a Job

  queuectl enqueue '{"id":"job1","command":"echo Hello World"}'

  2. Start Workers

  queuectl worker start --count 2

  3. Fail a Job (invalid command)

  queuectl enqueue '{"id":"job2","command":"invalidCommand"}'

  4. Observe Retries and DLQ

  Check logs for retries with exponential delay.

  After retries are exhausted, verify deadJob.json.

  5. Retry DLQ Job

  queuectl dlq retry job2

# Configuration Management

 You can configure retry parameters easily:

   queuectl config set max-retries 5

   queuectl config set backoff-base 3


# Status Command Example
 queuectl status
 
 Example output:

  Pending: 3 

  Processing: 1
  
  Completed: 5
  
  Failed: 0
  
  Dead: 2
  
  Active Workers: 2

# Assumptions & Trade-offs
  File-based persistence chosen for simplicity and visibility
  
  Workers run synchronously per process
  
  Commands executed via child_process.exec
  
  No external dependencies (for easy setup and testing)

# Demo Video
 [Link](https://youtu.be/hWeCQQuGp4U?si=CM3mmgo1HdtjpO3e)

# Author 
  Divya Prakash

  Backend Developer Intern Candidate