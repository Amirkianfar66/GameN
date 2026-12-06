import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import {initializeApp,deleteApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
import {createFirestorePlanetStore} from '../dist/planet-store.js';
import {verifyFoodArtPinPersistence} from '../test/planet-food-art-pins-control.mjs';
import {assertLocalEmulators,projectId} from '../../../infra/firebase/test/helpers.mjs';

test('Firestore persists old and successor Food art across service restarts and seat recovery',async()=>{
  assertLocalEmulators();
  const app=initializeApp({projectId},'food-art-pins-'+randomUUID());
  const db=getFirestore(app);
  try{
    await verifyFoodArtPinPersistence(createFirestorePlanetStore(db));
  }finally{
    await db.terminate();
    await deleteApp(app);
  }
});
