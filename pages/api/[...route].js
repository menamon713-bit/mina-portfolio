"use strict";
const handlers = {
 "contact": require("../../server/legacy-api/contact"),
 "health": require("../../server/legacy-api/health"),
 "public-page": require("../../server/legacy-api/public-page"),
 "admin/content": require("../../server/legacy-api/admin/content"),
 "admin/login": require("../../server/legacy-api/admin/login"),
 "admin/messages": require("../../server/legacy-api/admin/messages"),
 "admin/pages": require("../../server/legacy-api/admin/pages"),
 "admin/profile": require("../../server/legacy-api/admin/profile"),
 "admin/projects": require("../../server/legacy-api/admin/projects"),
 "admin/session": require("../../server/legacy-api/admin/session"),
 "admin/skills": require("../../server/legacy-api/admin/skills"),
 "admin/social": require("../../server/legacy-api/admin/social")
};
module.exports=async function apiRouter(req,res){
 const route=Array.isArray(req.query?.route)?req.query.route.join("/"):req.query?.route;
 const handler=typeof route==="string"?handlers[route]:null;
 if(!handler){res.setHeader("Cache-Control","no-store");return res.status(404).json({error:"Not found."});}
 return handler(req,res);
};
