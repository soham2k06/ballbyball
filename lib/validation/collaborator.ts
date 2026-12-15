/** Shapes of the collaborator API, shared by the routes and their hooks. */

export interface CollaboratorUser {
  /** The Collaborator row id, used to remove them. */
  id: string;
  name: string | null;
  email: string | null;
  image: string | null;
  joinedAt: string;
}

/** A profile the signed-in user joined by invite and can score on. */
export interface EditableProfile {
  /** The Collaborator row id, used to leave. */
  id: string;
  ownerId: string;
  code: string;
  name: string | null;
  image: string | null;
}

export interface CollaboratorsResponse {
  /** The owner's invite token, or null while the link is off. */
  inviteToken: string | null;
  /** People who can score on the signed-in user's profile. */
  collaborators: CollaboratorUser[];
  /** Profiles the signed-in user can score on. */
  profiles: EditableProfile[];
}

export interface InviteInfo {
  ownerName: string | null;
  ownerImage: string | null;
  ownerCode: string;
  /** Viewer is signed in and already a collaborator (or the owner). */
  joined: boolean;
  isOwner: boolean;
}
