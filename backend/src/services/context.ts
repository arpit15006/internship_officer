/** The acting user + request metadata threaded into services for auditing. */
export interface ActorContext {
  userId: string;
  userName: string;
  ip: string;
  /** Acting role, recorded on timeline entries (e.g. 'internship_cell'). */
  role?: string;
}

export const SYSTEM_ACTOR: ActorContext = {
  userId: 'system',
  userName: 'System',
  ip: '0.0.0.0',
};
