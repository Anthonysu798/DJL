// Test-only LAN-mode gateway: the real LAN listener and secure transport, no relay and no
// production credentials. LAN_TEST_HOST picks the advertised address (default loopback).
const {generateKeyPairSync}=require('node:crypto');
const {createBridgeSecureTransport}=require('../../remote-gateway/src/secure-transport.js');
const {buildLanRelayUrl,createLanServer}=require('../../remote-gateway/src/lan-server.js');
const keys=generateKeyPairSync('ed25519');
const jwk=keys.privateKey.export({format:'jwk'});
const b64=s=>Buffer.from(s,'base64url').toString('base64');
const advertised=process.env.LAN_TEST_HOST||'127.0.0.1';
const sessionId='lan-session';
let deviceState={macDeviceId:'lan-mac',macIdentityPrivateKey:b64(jwk.d),macIdentityPublicKey:b64(jwk.x),trustedPhones:{}};
let transport;
const server=createLanServer({host:advertised==='127.0.0.1'?'127.0.0.1':'0.0.0.0',port:0,getSessionId:()=>sessionId,getDeviceState:()=>deviceState,getDisplayName:()=>'LAN Mac',onPhoneSocket(ws){
  transport.bindLiveSendWireMessage(text=>{ws.send(text);return true;});
  ws.on('message',data=>transport.handleIncomingWireMessage(String(data),{sendControlMessage:message=>ws.send(JSON.stringify(message)),onApplicationMessage:text=>{const rpc=JSON.parse(text);if(rpc.id)transport.queueOutboundApplicationMessage(JSON.stringify({id:rpc.id,result:{requestId:rpc.id,method:rpc.method,params:rpc.params}}),{sendWireMessage:wire=>{ws.send(wire);return true;}});}}));
}});
server.listen().then(port=>{
  transport=createBridgeSecureTransport({sessionId,relayUrl:buildLanRelayUrl(advertised,port),persistTrustedPhone:false,deviceState,onTrustedPhoneUpdate(next){deviceState=next;}});
  console.log(JSON.stringify(transport.createPairingPayload()));
});
process.on('SIGTERM',()=>{server.close();process.exit(0);});
