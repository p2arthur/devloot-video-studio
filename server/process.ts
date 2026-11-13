import { spawn } from 'node:child_process';
export function run(command: string, args: string[], cwd?: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const process = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '', stderr = '';
    const timer = setTimeout(() => { process.kill('SIGKILL'); reject(new Error(`${command} exceeded the 10-minute time limit.`)); }, 600000);
    process.stdout.on('data', chunk => { stdout = (stdout + chunk).slice(-100000); });
    process.stderr.on('data', chunk => { stderr = (stderr + chunk).slice(-12000); });
    process.on('error', error => { clearTimeout(timer); reject(error); });
    process.on('close', code => { clearTimeout(timer); code === 0 ? resolve(stdout) : reject(new Error(`${command} exited ${code}: ${stderr.slice(-2500)}`)); });
  });
}
