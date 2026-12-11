// Business texting stays on native sms until carrier registration is done. No auto-send in this version.

/** What she sees above Send in a thread. */
export function threadComplianceLine(registered: boolean): string {
  if (registered) {
    return "Your business line is registered for A2P. Neatly still opens your phone to send. In-app sending comes after you connect a line.";
  }
  return "Texts open your phone. Get consent before you text clients. Register your business line for A2P before Neatly sends texts for you.";
}