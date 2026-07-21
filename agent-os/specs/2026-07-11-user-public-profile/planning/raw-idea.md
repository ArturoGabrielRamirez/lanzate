## Raw Idea

Perfil público de usuario /u/[username] — página pública con avatar, banner, bio, ubicación, stats (seguidores/siguiendo), sistema de follows, tabs de actividad/me gusta/comentarios. Usar los mismos componentes de edición de imagen que el perfil privado de Lanzate (MediaSelectorDialog + EntityBanner). Referencia: backup/features/profile/ — adaptar estructura visual, descartar gamificación. Schema V4 actual no tiene profileBio, location, profileIsPublic, showActivity, showLocation, UserFollow — requiere migration.
