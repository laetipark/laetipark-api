module.exports = {
	apps : [
		{
			name : "laetipark-api",
			script : "dist/main.js",
			cwd : "./",
			instances : 1,
			exec_mode : "fork",
			env : {
				NODE_ENV : "production"
			},
			max_memory_restart : "300M",
			time : true
		}
	]
};
