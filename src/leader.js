export class LeaderElection extends EventTarget {
  constructor(channel) {
    super();
    this.channel = channel;
    this.leaderId = null;
    channel.addEventListener('windowschange', () => this.update());
    this.update();
  }

  update() {
    const nextLeader = this.channel.entries.map((entry) => entry.id).sort()[0] ?? null;
    if (nextLeader === this.leaderId) return;
    this.leaderId = nextLeader;
    this.dispatchEvent(new CustomEvent('change', { detail: { leaderId: nextLeader, isLeader: nextLeader === this.channel.id } }));
  }

  get isLeader() {
    return this.leaderId === this.channel.id;
  }
}
