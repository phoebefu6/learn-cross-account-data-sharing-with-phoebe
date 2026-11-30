// Runs assets/xas-live.js headlessly in node (the same file the browser runs) and prints the canon JSON.
// Usage: node materials/xas-node.js > node.json | --rows <rung> | --selftest
var fs = require("fs"), path = require("path");
global.window = {};
global.document = undefined;
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "xas-sample.js"), "utf8"));
eval(fs.readFileSync(path.join(__dirname, "..", "assets", "xas-live.js"), "utf8"));
var E = window.XAS_ENGINE;
if (process.argv[2] === "--rows") {
  var s = E.run(process.argv[3]);
  s.rows.forEach(function (r) { console.log(r.id + "\t" + (r.allowed ? "ALLOW" : "BLOCK") + "\t" + r.last.side + "\t" + r.last.sid + "\t" + r.last.why + "\t" + JSON.stringify(r.ev)); });
  console.log(JSON.stringify({ planned: s.planned + "/" + s.plannedTotal, held: s.held + "/" + s.heldTotal, copies: s.copies, complete: s.complete, inAudit: s.inAudit, outside: s.outside, exposed: s.exposed }));
} else if (process.argv[2] === "--selftest") {
  console.log(JSON.stringify({ clean: E.selfTest(null), union: E.selfTest("union"), nodeny: E.selfTest("nodeny") }));
} else {
  process.stdout.write(JSON.stringify(E.canon(), null, 1));
}
