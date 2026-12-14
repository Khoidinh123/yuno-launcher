export function checkedStorageFetch(fetcher=globalThis.fetch) {
 return async (input, init) => {
  const response=await fetcher(input,init);
  const method=(init?.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  if(method==='PUT' && !response.ok && response.status!==412) throw new Error('Account storage write failed');
  return response;
 };
}
