/** The acting user + request metadata threaded into services for auditing. */
export interface ActorContext {
  userId: string;
  userName: string;
  ip: string;
}

export const SYSTEM_ACTOR: ActorContext = {
  userId: 'system',
  userName: 'System',
  ip: '0.0.0.0',
};
