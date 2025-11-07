import { exec } from 'child_process';
import fs, { readFileSync } from 'fs';

const filePath = 'job.json';
const stopFile = 'stop.json';
const deadJobs = [];
    const showHelp = () => {
    const reset = "\x1b[0m";
    const cyan = "\x1b[36m";
    const yellow = "\x1b[33m";

    console.log(`${yellow}All valid commands are${reset}`);
    console.log(`queuectl enqueue '{"id":"{your jobID}","command":"{your command}"}'  ${cyan}Add a new job to the queue${reset}`);
    console.log(`queuectl worker start --count <number>  ${cyan}Start workers to process jobs${reset}`);
    console.log(`queuectl worker stop  ${cyan}Stop all workers${reset}`);
    console.log(`queuectl status  ${cyan}Show the status of the queue${reset}`);
    console.log(`queuectl list --state <state>  ${cyan}List jobs by state${reset}`);
    console.log(`queuectl dlq list  ${cyan}List all dead-letter jobs${reset}`);
    console.log(`queuectl dlq retry <jobId>  ${cyan}Retry a dead-letter job${reset}`);
    console.log(`queuectl set max-retries <number>  ${cyan}Set the maximum number of retries for failed jobs${reset}`);
};


const CreateJob = (job) => {
	job.state = 'pending';
	job.attempts = 0;
	job.max_retries = 3;
	job.created_at = new Date();
	job.updated_at = new Date();
	let jobs = [];
	if (fs.existsSync(filePath)) {
			const data = fs.readFileSync(filePath, 'utf-8');
			jobs = JSON.parse(data);
	}
	for (const j of jobs) {
		if (j.id === job.id) {
			return 'Job is already present with this jobId';
		}
	}
	jobs.push(job);
	fs.writeFileSync(filePath, JSON.stringify(jobs));
	return 'Your Job is successfully saved';
};

let activeProcess = 0;
const workersHandler = async count => {
	const base = 2;
	let jobs = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
	const stopHandler = JSON.parse(fs.readFileSync(stopFile, 'utf-8'));
	stopHandler.stop = false;
	stopHandler.running = true;
	fs.writeFileSync(stopFile, JSON.stringify(stopHandler));

	const isAllJobsCompleted = () => {
		const pendingJobs = jobs.find(
			j => j.state === 'pending' || j.state === 'processing'
		);
		if (!pendingJobs && activeProcess === 0) {
			console.log('All jobs have been completed!');
			return true;
		}
		return false;
	};

    const f = ()=>{
        const stopHandler2 = JSON.parse(
                    fs.readFileSync(stopFile, 'utf-8')
                );
        return stopHandler2.stop && stopHandler2.running;
    }
    const activeWorkersCount = (workers) => {
        const data = JSON.parse(
                    fs.readFileSync(stopFile, 'utf-8')
                );
         data.activeWorkers = workers;
         fs.writeFileSync(stopFile, JSON.stringify(data));
    };

	const runJob = job => {
		job.state = 'processing';
		job.updated_at = new Date();
		exec(job.command, err => {
			if (err) {
				job.attempts++;
                if(f()){
                    // console.log('Stopping workers as per request...');
                    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                    data.running = false;
                    fs.writeFileSync(filePath, JSON.stringify(data));
                    return;
                }
				if (isAllJobsCompleted()) {
					console.log('All jobs completed');
					const stopHandler1 = JSON.parse(
						fs.readFileSync(stopFile, 'utf-8')
					);
					stopHandler1.stop = false;
					stopHandler1.running = false;
					fs.writeFileSync(stopFile, JSON.stringify(stopHandler1));
                    // const allJobs = JSON.parse(fs.readFileSync('jobs.json', 'utf-8'));
                    // allJobs.filter(j=>j.state !== 'dead');
                    // fs.writeFileSync('jobs.json', JSON.stringify(allJobs));
					return;
				}
                const data = JSON.parse(fs.readFileSync(stopFile, 'utf-8'));
                const max_retries = data.maxRetries;
				if (job.attempts > max_retries) {
					job.state = 'dead';
					console.log(`${job.id} failed permanently and move to deadJobs`);
					deadJobs.push(job);
                    const updatedJobs = jobs.filter(j=>j.state !== "dead");
                    fs.writeFileSync("job.json",JSON.stringify(updatedJobs));
					fs.writeFileSync("deadJob.json", JSON.stringify(deadJobs));
				} else {
					job.state = 'pending';
					const delay = base ** job.attempts * 1000;
					console.log(
						`Retrying ${job.id} in ${delay / 1000}s...`
					);
					setTimeout(() => runJob(job), delay);
				}
			} else {
				job.state = 'completed';
				console.log(`${job.id} completed successfully`);
			}

			activeProcess = Math.max(activeProcess - 1, 0);
            activeWorkersCount(activeProcess);
			fs.writeFileSync(filePath, JSON.stringify(jobs));
		});
	};
	const checkAndRunJobs = () => {
		while (activeProcess <= count) {
			const job = jobs.find(j => j.state === 'pending');
            if(f()){
                    console.log('Stopping workers as per request...');
                    const data = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
                    data.running = false;
                    fs.writeFileSync(filePath, JSON.stringify(data));
                    return;
                }
			if (!job) {
				return;
			}
             job.state = 'processing';
             fs.writeFileSync(filePath, JSON.stringify(jobs));
			activeProcess++;
            activeWorkersCount(activeProcess);
			runJob(job);
		}
		setTimeout(checkAndRunJobs, 1000);
	};

	checkAndRunJobs();
};

const stopWorkers = () => {
	const stopHandler = JSON.parse(fs.readFileSync(stopFile, 'utf-8'));
	stopHandler.stop = true;
	fs.writeFileSync(stopFile, JSON.stringify(stopHandler));
};

const status = () => {
    const jobs = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const data = JSON.parse(fs.readFileSync(stopFile, 'utf-8'));
    console.log(`Active Workers: ${data.activeWorkers}`);
    
    jobs.forEach(job => {
        console.log(`${job.id} : ${job.state}`);
    })
};

const listOfJobsByState = (state) => {
    const jobs = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    const jobWithState = jobs.filter(job => job.state === state);
    if(jobWithState.length === 0){
        console.log(`No jobs found with state: ${state}`);
        return;
    }
    jobWithState.forEach(job => console.log(`${job.id} : ${job.state}`));
    return;
}

const viewDeadJobs = () => {
    const jobs = JSON.parse(fs.readFileSync("deadJob.json", 'utf-8'));
    if(jobs.length === 0){
        console.log("No dead jobs found");
        return;
    }

    jobs.forEach(job => console.log(`${job.id} : ${job.state} : Attempts - ${job.attempts}`));
    return;
};

const retryDeadJob = (jobId)=>{
       const deadJobs = JSON.parse(fs.readFileSync("deadJob.json","utf-8"));
       let job = null;
       deadJobs.forEach((d)=>{
        if(d.id === jobId){
            job = d;
        }
       })
       if(!job){
           console.log(`There is no any dead job present with this jobId : ${jobId}`);
           return;
        } else{
            const jobs = JSON.parse((fs.readFileSync("job.json","utf-8")));
            const updatedDeadJobs = deadJobs.filter(d => d.id !== jobId);
            job.attempts = 0;
            job.state = "pending";
            job.updated_at = new Date();
          jobs.push(job);
          fs.writeFileSync("job.json",JSON.stringify(jobs));
          fs.writeFileSync("deadJob.json",JSON.stringify(updatedDeadJobs));
          return;
       }
};

const resetMaxRetries = (maxRetries) => {
     if (isNaN(maxRetries) || maxRetries < 0) {
    console.log("Invalid value. Please provide a positive number.");
    return;
  }

    const data = JSON.parse(fs.readFileSync(stopFile, 'utf-8'));
    data.maxRetries = maxRetries;
    fs.writeFileSync(stopFile, JSON.stringify(data));
    console.log('Max retries updated successfully');
}

export default { CreateJob, workersHandler, stopWorkers,status, listOfJobsByState, viewDeadJobs, retryDeadJob, resetMaxRetries, showHelp };
