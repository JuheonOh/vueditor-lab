type QueueTask = () => Promise<void>;

export class AsyncQueue {
  private readonly pending: QueueTask[] = [];
  private readonly concurrency: number;
  private activeCount = 0;

  constructor(concurrency: number) {
    this.concurrency = Math.max(1, concurrency);
  }

  enqueue(task: QueueTask): void {
    this.pending.push(task);
    this.drain();
  }

  private drain(): void {
    while (this.activeCount < this.concurrency && this.pending.length > 0) {
      const task = this.pending.shift();
      if (!task) {
        return;
      }
      this.activeCount += 1;
      void task()
        .catch(() => undefined)
        .finally(() => {
          this.activeCount -= 1;
          this.drain();
        });
    }
  }
}
