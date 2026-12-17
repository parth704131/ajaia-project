type CloseConnection = () => void;

const sessions = new Map<string, Map<string, Map<string, CloseConnection>>>();

export function registerCollaborationSession(
  documentId: string,
  userId: string,
  socketId: string,
  close: CloseConnection,
) {
  const users = sessions.get(documentId) ?? new Map();
  const sockets = users.get(userId) ?? new Map();
  sockets.set(socketId, close);
  users.set(userId, sockets);
  sessions.set(documentId, users);
}

export function unregisterCollaborationSession(
  documentId: string,
  userId: string,
  socketId: string,
) {
  const users = sessions.get(documentId);
  const sockets = users?.get(userId);
  sockets?.delete(socketId);
  if (sockets?.size === 0) users?.delete(userId);
  if (users?.size === 0) sessions.delete(documentId);
}

export function closeUserDocumentSessions(documentId: string, userId: string) {
  const sockets = sessions.get(documentId)?.get(userId);
  for (const close of sockets?.values() ?? []) close();
}

export function closeDocumentRoom(documentId: string) {
  const users = sessions.get(documentId);
  for (const sockets of users?.values() ?? []) {
    for (const close of sockets.values()) close();
  }
}
