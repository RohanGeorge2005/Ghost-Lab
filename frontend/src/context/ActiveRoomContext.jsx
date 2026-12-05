import { createContext, useCallback, useContext, useState } from "react";
import { filesApi, getApiBase } from "../services/api";
import { sha256File } from "../utils/checksum";

const ActiveRoomContext = createContext(null);
const CHUNK_SIZE = 5 * 1024 * 1024;

export function ActiveRoomProvider({ children }) {
  const [activeRoom, setActiveRoom] = useState(null);

  const uploadFilesToActiveRoom = useCallback(
    async (fileList) => {
      if (!activeRoom?.id) {
        return { ok: false, error: "Join a room first" };
      }
      const files = Array.from(fileList || []);
      if (files.length === 0) return { ok: false, error: "No files dropped" };

      const uploadedNames = [];
      for (const file of files) {
        const checksum = await sha256File(file);
        const session = await filesApi.createUploadSession(activeRoom.id, {
          filename: file.name,
          file_size: file.size,
          checksum,
        });

        const apiBase = getApiBase();
        const targetUrl = session.upload_url.startsWith("http")
          ? session.upload_url
          : `${apiBase}${session.upload_url}`;

        if (session.storage_backend === "local" && file.size > CHUNK_SIZE) {
          let offset = 0;
          let chunkIdx = 0;
          while (offset < file.size) {
            const slice = file.slice(offset, offset + CHUNK_SIZE);
            const url = chunkIdx === 0 ? targetUrl : `${targetUrl}?append=true`;
            const res = await fetch(url, { method: "PUT", body: slice });
            if (!res.ok) throw new Error("Chunk upload failed");
            offset += slice.size;
            chunkIdx++;
          }
        } else {
          const res = await fetch(targetUrl, { method: "PUT", body: file });
          if (!res.ok) throw new Error("Upload failed");
        }

        await filesApi.completeUpload(activeRoom.id, {
          file_id: session.file_id,
          checksum,
        });
        uploadedNames.push(file.name);
      }

      if (activeRoom.onUploaded) {
        activeRoom.onUploaded();
      }
      return { ok: true, names: uploadedNames };
    },
    [activeRoom]
  );

  return (
    <ActiveRoomContext.Provider
      value={{ activeRoom, setActiveRoom, uploadFilesToActiveRoom }}
    >
      {children}
    </ActiveRoomContext.Provider>
  );
}

export function useActiveRoom() {
  const ctx = useContext(ActiveRoomContext);
  if (!ctx) throw new Error("useActiveRoom must be used inside ActiveRoomProvider");
  return ctx;
}
