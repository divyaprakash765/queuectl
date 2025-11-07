#!/usr/bin/env node

/**
 * queuectl
 * CLI tool to manage background jobs and workers
 *
 * @author divya <https://github.com/divyaprakash765>
 */
import jobsHandler from './jobsHandler.js';
const { CreateJob, workersHandler, stopWorkers, status, listOfJobsByState, viewDeadJobs, retryDeadJob, resetMaxRetries, showHelp } = jobsHandler;
import cli from './utils/cli.js';
import init from './utils/init.js';
import log from './utils/log.js';

const { flags, input } = cli;
const { clear, debug } = flags;

(async () => {
	await init({ clear });
	debug && log(flags);
	if(input.includes(`help`)){
		showHelp();
		return;
	};
	if(input[0] === "enqueue" && input[1]){
		try {
			const job = JSON.parse(input[1]);
			const res = await CreateJob(job);
			console.log(res);
		} catch (error) {
			console.error(error);
		}
	}
	else if (input[0] === "worker") {
  if (input[1] === "start") {
    const countFlag = input.indexOf("--count");
    const count = countFlag !== -1 && input[countFlag + 1] 
      ? Number(input[countFlag + 1]) 
      : 1;

    if (isNaN(count)) {
      console.log("Invalid count value. Usage: queuectl worker start --count <number>");
    } else {
      workersHandler(count);
    }

  } else if (input[1] === "stop") {
    stopWorkers();
  } else {
    console.log("Invalid worker command. Try:");
    console.log(" queuectl worker start --count <number>");
    console.log("  queuectl worker stop");
  }
} else if(input[0] === "status"){
	status();
} else if(input[0] === "list"){
	 const state = flags.state; // support both ways
  if (!state) {
    console.log("Please provide a state. Usage: queuectl list --state <state>");
    return;
  }

  const validStates = ["pending", "processing", "completed", "failed"];
  if (!validStates.includes(state)) {
    console.log(`Invalid state "${state}". Valid states: ${validStates.join(", ")}`);
    return;
  }

  listOfJobsByState(state);
  return;
} else if(input[0] === "dlq"){
      if(input[1] === "list"){
          viewDeadJobs();
	  } else if(input[1] === "retry"){
        const jobId = input[2];
        if(jobId) retryDeadJob(jobId);
		else console.log(`Please provide jobId. Usage: queue dlq retry <jobId>`);
	  }
} else if(input[0] === "set"){
	if(input[1] === "max-retries"){
		if(input[2]){
           resetMaxRetries(input[2]);
		} else{
			console.log(`Please provide maxRetries value. Usage: queuectl set max-retries <number>`);
		}
	} else{
		console.log(`Invalid set command. Try: queuectl set max-retries <number>`);
	}
} else{
	console.log(`Invalid command. Try 'queuectl help' for more information.`);
}
})();