import {getStore} from '@netlify/blobs';
import {checkedStorageFetch} from '../../server/storage-fetch.mjs';
export default async (_request, context) => {
 if(context.deploy.context!=='production')return new Response(null,{status:204});
 const store=getStore({name:'cacon-accounts-v1-production',consistency:'strong',fetch:checkedStorageFetch()});
 for(const prefix of ['sessions/','limits/','devices/','presence/','badge-tokens/','badge-presence/']) {
  for await(const page of store.list({prefix,paginate:true})) {
   for(const {key} of page.blobs) {
    const item=await store.getWithMetadata(key,{type:'json'});
    // Only discard expired keys from our session/rate-limit namespaces.
    if(item?.data?.expires && item.data.expires<Date.now()-24*60*60*1000) await store.delete(key);
   }
  }
 }
 return new Response(null,{status:204});
};
export const config={schedule:'17 3 * * *'};
