Java.perform(function () {
    var PinBypass = Java.use("infosecadventures.allsafe.challenges.PinBypass");

    PinBypass.checkPin.implementation = function (pin) {
        console.log("[*] checkPin called with: " + pin);
        var result = this.checkPin(pin);
        console.log("[*] Original result: " + result);
        
        console.log("[*] Forcing result to: true");
        return true;   
    };
});
