import {getStore} from '@netlify/blobs';
import {checkedStorageFetch} from '../../server/storage-fetch.mjs';
import {createAuthHandler} from '../../server/auth.mjs';
export default async (request, context) => {
 const scope = context.deploy.context==='production' ? 'production' : 'preview-'+(context.deploy.id);
 const store = getStore({name:'cacon-accounts-v1-'+scope, consistency:'strong',fetch:checkedStorageFetch()});
 return createAuthHandler(store,{getIP:()=>context.ip || 'unknown'})(request);
};
export const config = {path:'/api/auth/*', rateLimit:{action:'rate_limit',aggregateBy:['ip','domain'],windowSize:60,windowLimit:30}};
