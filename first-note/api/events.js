import {api} from '../worker/api.mjs';
export default {fetch(request){return api(request,process.env)}};
