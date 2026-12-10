Java.perform(function () {
    var PinBypass = Java.use("infosecadventures.allsafe.challenges.PinBypass");

    PinBypass.checkPin.implementation = function (pin) {
        console.log("[*] checkPin called with: " + pin);
        var result = this.checkPin(pin); // original call (optional)
        console.log("[*] Original result: " + result);

        // Force return value to true, regardless of input
        return true;
    };
});
