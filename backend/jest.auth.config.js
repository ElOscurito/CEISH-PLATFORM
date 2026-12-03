module.exports = {
  rootDir: "src",
  testRegex:
    "(common/(annexes/annex2-schedule|auth/session\\.util|guards/auth\\.guard)|modules/extensions/.*)\\.spec\\.ts$",
  transform: {
    "^.+\\.(t|j)s$": "ts-jest",
  },
  testEnvironment: "node",
};
