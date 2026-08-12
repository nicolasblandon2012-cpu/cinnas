const PREFIX = process.env.PREFIX || ".";

const commands = {

    // ─────────────────────────────────
    // TICKET
    // ─────────────────────────────────

    ticket: [
        [`${PREFIX}claim`, "claim the ticket"],
        [`${PREFIX}unclaim`, "release the ticket"],
        [`${PREFIX}close [reason]`, "close the ticket"],
        [`${PREFIX}lock`, "lock the ticket"],
        [`${PREFIX}unlock`, "unlock the ticket"],
        [`${PREFIX}rename <name>`, "rename the ticket"],
        [`${PREFIX}move <category>`, "move the ticket"],
        [`${PREFIX}priority`, "mark the ticket as priority"],
        [`${PREFIX}unpriority`, "remove priority"]
    ],

    // ─────────────────────────────────
    // MESSAGING
    // ─────────────────────────────────

    messaging: [
        [`${PREFIX}send <message>`, "reply to the member"]
    ],

    // ─────────────────────────────────
    // USERS
    // ─────────────────────────────────

    users: [
        [`${PREFIX}user <mention | id | username | nickname>`, "view member information"],
        [`${PREFIX}userinfo <mention | id | username | nickname>`, "view member information"],
        [`${PREFIX}whois <mention | id | username | nickname>`, "view member information"],
        [`${PREFIX}avatar <mention | id | username | nickname>`, "view a member's avatar"],
        [`${PREFIX}av <mention | id | username | nickname>`, "view a member's avatar"],
        [`${PREFIX}banner <mention | id | username | nickname>`, "view a member's banner"],
        [`${PREFIX}permissions <mention | id | username | nickname>`, "view a member's permissions"],
        [`${PREFIX}perms <mention | id | username | nickname>`, "view a member's permissions"],
        [`${PREFIX}id <mention | id | username | nickname>`, "view a member's ID"],
        [`${PREFIX}created <mention | id | username | nickname>`, "view account creation date"],
        [`${PREFIX}add @user`, "add a user to the ticket"],
        [`${PREFIX}remove @user`, "remove a user from the ticket"]
    ],

    // ─────────────────────────────────
    // NOTES
    // ─────────────────────────────────

    notes: [
        [`${PREFIX}note <text>`, "add an internal note"],
        [`${PREFIX}notes`, "view ticket notes"]
    ],

    // ─────────────────────────────────
    // MODERATION
    // ─────────────────────────────────

    moderation: [

        [`${PREFIX}history @user`, "view moderation history"],
        [`${PREFIX}modhistory @user`, "view moderation history"],

        [`${PREFIX}warn @user <reason>`, "warn a member"],
        [`${PREFIX}warnings @user`, "view member warnings"],
        [`${PREFIX}warns @user`, "view member warnings"],
        [`${PREFIX}unwarn @user <number>`, "remove a warning"],
        [`${PREFIX}clearwarns @user`, "clear all warnings"],
        [`${PREFIX}clearwarnings @user`, "clear all warnings"],

        [`${PREFIX}ban @user <reason>`, "ban a member"],
        [`${PREFIX}hardban @user <reason>`, "permanently ban a member"],
        [`${PREFIX}softban @user <reason>`, "ban then immediately unban a member"],
        [`${PREFIX}tempban @user <time> <reason>`, "temporarily ban a member"],
        [`${PREFIX}unban <userID>`, "unban a member"],
        [`${PREFIX}banlist`, "view the server's banned members"],
        [`${PREFIX}bans`, "view the server's banned members"],

        [`${PREFIX}kick @user <reason>`, "kick a member"],

        [`${PREFIX}timeout @user <time> <reason>`, "timeout a member"],
        [`${PREFIX}mute @user <time> <reason>`, "timeout a member"],
        [`${PREFIX}untimeout @user`, "remove a timeout"],
        [`${PREFIX}unmute @user`, "remove a timeout"],
        [`${PREFIX}muted`, "view members currently timed out"],
        [`${PREFIX}timeouts`, "view members currently timed out"],

        [`${PREFIX}nick @user <nickname>`, "change a member's nickname"],
        [`${PREFIX}resetnick @user`, "reset a member's nickname"],

        [`${PREFIX}role @user <role>`, "add a role to a member"],
        [`${PREFIX}addrole @user <role>`, "add a role to a member"],
        [`${PREFIX}remove-role @user <role>`, "remove a role from a member"],
        [`${PREFIX}removerole @user <role>`, "remove a role from a member"],

        [`${PREFIX}purge <1-100>`, "delete messages"],
        [`${PREFIX}clear <1-100>`, "delete messages"],

        [`${PREFIX}blacklist @user`, "blacklist a member"],
        [`${PREFIX}unblacklist @user`, "remove a member from the blacklist"]
    ],

    // ─────────────────────────────────
    // MASS MODERATION
    // ─────────────────────────────────

    massModeration: [
        [`${PREFIX}masskick <user1, user2, ...> <reason>`, "kick multiple members"],
        [`${PREFIX}massban <user1, user2, ...> <reason>`, "ban multiple members"],
        [`${PREFIX}massunban <userID1, userID2, ...>`, "unban multiple members"],
        [`${PREFIX}masstimeout <user1, user2, ...> <time> <reason>`, "timeout multiple members"],
        [`${PREFIX}massmute <user1, user2, ...> <time> <reason>`, "timeout multiple members"],
        [`${PREFIX}massuntimeout <user1, user2, ...>`, "remove timeout from multiple members"],
        [`${PREFIX}massunmute <user1, user2, ...>`, "remove timeout from multiple members"],
        [`${PREFIX}masswarn <user1, user2, ...> <reason>`, "warn multiple members"],
        [`${PREFIX}massrole <user1, user2, ...> <role>`, "add a role to multiple members"],
        [`${PREFIX}massaddrole <user1, user2, ...> <role>`, "add a role to multiple members"],
        [`${PREFIX}massremoverole <user1, user2, ...> <role>`, "remove a role from multiple members"]
    ],

    // ─────────────────────────────────
    // JAILS
    // ─────────────────────────────────

    jails: [
        [`${PREFIX}jail @user <reason>`, "jail a member"],
        [`${PREFIX}unjail @user`, "release a member from jail"],
        [`${PREFIX}jailstatus @user`, "view a member's jail status"],
        [`${PREFIX}jails`, "view all currently jailed members"],
        [`${PREFIX}setjailrole <role>`, "set the role used for jailing members"],
        [`${PREFIX}setjailchannel <channel>`, "set the channel jailed members can talk in"]
    ],

    // ─────────────────────────────────
    // CHANNELS
    // ─────────────────────────────────

    channels: [
        [`${PREFIX}lockdown`, "lock the current channel"],
        [`${PREFIX}unlockdown`, "remove lockdown from the current channel"],
        [`${PREFIX}channelinfo`, "view info about the current channel"],
        [`${PREFIX}cinfo`, "view info about the current channel"]
    ],

    // ─────────────────────────────────
    // SERVER
    // ─────────────────────────────────

    server: [
        [`${PREFIX}serverinfo`, "view server information"],
        [`${PREFIX}si`, "view server information"],
        [`${PREFIX}servericon`, "view the server icon"],
        [`${PREFIX}serverbanner`, "view the server banner"]
    ],

    // ─────────────────────────────────
    // UTILITIES
    // ─────────────────────────────────

    utilities: [
        [`${PREFIX}ping`, "check bot latency"],
        [`${PREFIX}uptime`, "view bot uptime"],
        [`${PREFIX}botinfo`, "view bot information"],
        [`${PREFIX}about`, "view bot information"],
        [`${PREFIX}invite`, "get the bot invite"],
        [`${PREFIX}inv`, "get the bot invite"],

        [`${PREFIX}userinfo <mention | id | username | nickname>`, "view member information"],
        [`${PREFIX}user <mention | id | username | nickname>`, "view member information"],
        [`${PREFIX}whois <mention | id | username | nickname>`, "view member information"],

        [`${PREFIX}avatar <mention | id | username | nickname>`, "view a member's avatar"],
        [`${PREFIX}av <mention | id | username | nickname>`, "view a member's avatar"],
        [`${PREFIX}banner <mention | id | username | nickname>`, "view a member's banner"],

        [`${PREFIX}serverinfo`, "view server information"],
        [`${PREFIX}si`, "view server information"],
        [`${PREFIX}servericon`, "view the server icon"],
        [`${PREFIX}serverbanner`, "view the server banner"],

        [`${PREFIX}roleinfo @role`, "view role information"],
        [`${PREFIX}ri @role`, "view role information"],

        [`${PREFIX}channelinfo`, "view channel information"],
        [`${PREFIX}ci`, "view channel information"],

        [`${PREFIX}membercount`, "view member count"],
        [`${PREFIX}members`, "view member count"],

        [`${PREFIX}permissions <mention | id | username | nickname>`, "view member permissions"],
        [`${PREFIX}perms <mention | id | username | nickname>`, "view member permissions"],

        [`${PREFIX}id <mention | id | username | nickname>`, "view a member's ID"],
        [`${PREFIX}created <mention | id | username | nickname>`, "view account creation date"],

        [`${PREFIX}emoji <id | name>`, "view an emoji"],
        [`${PREFIX}say <message>`, "send a message as the bot"],
        [`${PREFIX}echo <message>`, "send a message as the bot"],
        [`${PREFIX}poll <question>`, "create a poll"],

        [`${PREFIX}transcript`, "create a ticket transcript"],
        [`${PREFIX}remind <time>`, "set a ticket reminder"],
        [`${PREFIX}slowmode <time>`, "set ticket slowmode"],
        [`${PREFIX}slowmode off`, "disable slowmode"],
        [`${PREFIX}stats`, "view ModMail statistics"],
        [`${PREFIX}staffstats`, "view staff statistics"]
    ],

    // ─────────────────────────────────
    // FUN
    // ─────────────────────────────────

    fun: [
        [`${PREFIX}8ball <question>`, "ask the magic 8ball"],
        [`${PREFIX}8b <question>`, "ask the magic 8ball"],

        [`${PREFIX}coinflip`, "flip a coin"],
        [`${PREFIX}coin`, "flip a coin"],

        [`${PREFIX}roll [number]`, "roll a random number"],
        [`${PREFIX}dice [sides]`, "roll a die"],

        [`${PREFIX}rps <rock | paper | scissors>`, "play rock paper scissors"],
        [`${PREFIX}rockpaperscissors <rock | paper | scissors>`, "play rock paper scissors"],

        [`${PREFIX}rate [user]`, "rate a user"],
        [`${PREFIX}ship @user1 @user2`, "calculate compatibility"],
        [`${PREFIX}love [user]`, "calculate love"],

        [`${PREFIX}pp [user]`, "measure pp"],

        [`${PREFIX}hug [user]`, "hug a user"],
        [`${PREFIX}kiss [user]`, "kiss a user"],
        [`${PREFIX}pat [user]`, "pat a user"],
        [`${PREFIX}slap [user]`, "slap a user"],
        [`${PREFIX}bite [user]`, "bite a user"],
        [`${PREFIX}boop [user]`, "boop a user"],
        [`${PREFIX}highfive [user]`, "high five a user"],
        [`${PREFIX}wave [user]`, "wave at a user"],
        [`${PREFIX}dance [user]`, "dance with a user"],
        [`${PREFIX}laugh [user]`, "laugh with a user"],
        [`${PREFIX}cry [user]`, "cry with a user"],

        [`${PREFIX}compliment [user]`, "compliment a user"],
        [`${PREFIX}insult [user]`, "insult a user"],
        [`${PREFIX}mock <text>`, "mock some text"],
        [`${PREFIX}reverse <text>`, "reverse some text"],
        [`${PREFIX}owo <text>`, "turn text into owo"]
    ]

};

module.exports = commands;