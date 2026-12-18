// No parsing, exchange, storage or outbound calls. Query parameters may already
// have reached the hosting server; this inactive callback must not be used.
if(location.search||location.hash)history.replaceState(null,'',location.pathname);
