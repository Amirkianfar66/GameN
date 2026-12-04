import {deleteApp,initializeApp} from 'firebase/app';
import {getToken,initializeAppCheck,ReCaptchaEnterpriseProvider} from 'firebase/app-check';
import {browserSessionPersistence,initializeAuth,signInAnonymously} from 'firebase/auth';
import {readHostedConfiguration} from './hosted-config.js';
import {postHostedPlanetFoodDelivery,postHostedPlanetPhaseWait,postHostedPlanetRequest} from './planet-request.js';
import {createCloudflarePlanetAuthority,stagedPlanetRoute} from './planet-cloudflare.js';
import {readPlanetRequest} from '../planet/request.js';
import type {HostedRequestPorts} from './hosted-request.js';
import type {PlanetServiceConnection} from '../planet/session.js';
let instances=0;

/** Uses Integration's configured Firebase project and planetApi; never creates cloud resources. */
export function createHostedPlanetConnection(input:unknown):PlanetServiceConnection{
 const config=readHostedConfiguration(input);
 if(!globalThis.isSecureContext||globalThis.location?.origin!==config.pageOrigin)throw new TypeError('Planet must run at its configured HTTPS origin');
 if('FIREBASE_APPCHECK_DEBUG_TOKEN' in globalThis)throw new TypeError('Debug attestation is not a hosted configuration');
 if(config.projectId==='gamen-mothership-staging'&&!config.planetAuthority)throw new TypeError('Staging Planet requires its match authority');
 const app=initializeApp({projectId:config.projectId,apiKey:config.apiKey,appId:config.appId,authDomain:config.authDomain,messagingSenderId:config.messagingSenderId},`mothership-planet-${++instances}`);
 const appCheck=initializeAppCheck(app,{provider:new ReCaptchaEnterpriseProvider(config.recaptchaEnterpriseSiteKey),isTokenAutoRefreshEnabled:true});
 const auth=initializeAuth(app,{persistence:browserSessionPersistence});
 const ports:HostedRequestPorts={
  async getIdToken(){if(!auth.currentUser)throw new Error('Not signed in');return auth.currentUser.getIdToken();},
  getAppCheckToken:async()=>(await getToken(appCheck)).token,fetch:globalThis.fetch.bind(globalThis),
 };
 const currentUid=()=>auth.currentUser?.uid??null;
 const cloudflare=config.planetAuthority?createCloudflarePlanetAuthority(config.planetAuthority.origin,{
  fetch:ports.fetch,currentUid,
  credentials:async renew=>{
   const user=auth.currentUser;if(!user)throw new Error('Not signed in');
   const [idToken,proof]=await Promise.all([user.getIdToken(renew),getToken(appCheck,renew)]);
   return {idToken,appCheckToken:proof.token};
  },
  async ticketDigest(ticket){
   const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(ticket)));
   return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  },
  websocket:(url,protocols)=>new WebSocket(url,protocols),clock:{now:()=>performance.now()},
  scheduler:{setTimeout:(fn,delay)=>globalThis.setTimeout(fn,delay),
   clearTimeout:handle=>globalThis.clearTimeout(handle as ReturnType<typeof setTimeout>)},
 }):null;
 const network=()=>cloudflare?.network(navigator.onLine);
 if(cloudflare){network();globalThis.addEventListener('online',network);globalThis.addEventListener('offline',network);}
 const historical=(matchId:string)=>!cloudflare||stagedPlanetRoute({operation:'read',matchId})==='firebase';
 return {mode:'authenticated',currentUid,
  async signIn(){await auth.authStateReady();await getToken(appCheck);return auth.currentUser?.uid??(await signInAnonymously(auth)).user.uid;},
  request:async (request,signal)=>{
   const body=readPlanetRequest(request);
   if(cloudflare){
    const route=stagedPlanetRoute(body);
    if(route==='gateway')return cloudflare.gatewayRequest(body);
    if(route==='socket')return cloudflare.command(body,signal);
   }
   return postHostedPlanetRequest(config,ports,body,undefined,signal);
  },
  ...(cloudflare?{matchDelivery:cloudflare.matchDelivery}:{}),
  phaseWait:async (request,signal)=>historical(request.matchId)?postHostedPlanetPhaseWait(config,ports,request,signal):'unsupported',
  foodDelivery:{
   watch:async (request,signal,receive,keepalive)=>{
    if(!historical(request.matchId))throw new Error('Food follows the active match authority');
    return postHostedPlanetFoodDelivery(config,ports,request,signal,receive,keepalive);
   },
   clock:async (request,signal)=>{
    if(!historical(request.matchId))throw new Error('Food follows the active match authority');
    return postHostedPlanetFoodDelivery(config,ports,request,signal);
   },
  },
  dispose:async ()=>{
   if(cloudflare){globalThis.removeEventListener('online',network);globalThis.removeEventListener('offline',network);cloudflare.dispose();}
   await deleteApp(app);
  },
 };
}
