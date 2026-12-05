// The user's saved preference for the menu and game music.
export const PLANET_MUSIC_PREFERENCE='mothership:playtest:lobby-music';

export function readPlanetMusicPreference(win){
 try{return win.localStorage.getItem(PLANET_MUSIC_PREFERENCE)!=='off';}
 catch{return true;}
}

export function savePlanetMusicPreference(win,enabled){
 try{win.localStorage.setItem(PLANET_MUSIC_PREFERENCE,enabled?'on':'off');}catch{/* Tab-local preference. */}
}
