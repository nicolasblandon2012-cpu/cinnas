const PREFIX = process.env.PREFIX || ".";

const commands = {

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

  messaging: [
    [`${PREFIX}send <message>`, "reply to the member"]
  ],

  users: [
    [`${PREFIX}user <mention | id | username>`, "view member information"],
    [`${PREFIX}userinfo <mention | id | username>`, "view member information"],
    [`${PREFIX}whois <mention | id | username>`, "view member information"],
    [`${PREFIX}avatar <mention | id | username>`, "view a member's avatar"],
    [`${PREFIX}av <mention | id | username>`, "view a member's avatar"],
    [`${PREFIX}banner <mention | id | username>`, "view a member's banner"],
    [`${PREFIX}permissions <mention | id | username>`, "view a member's permissions"],
    [`${PREFIX}perms <mention | id | username>`, "view a member's permissions"],
    [`${PREFIX}add @user`, "add a user to the ticket"],
    [`${PREFIX}remove @user`, "remove a user from the ticket"]

  ],

  notes: [
    [`${PREFIX}note <text>`, "add an internal note"],
    [`${PREFIX}notes`, "view ticket notes"]
  ],

  moderation: [

    // history
    [`${PREFIX}history @user`, "view moderation history"],
    [`${PREFIX}modhistory @user`, "view moderation history"],

    // warns
    [`${PREFIX}warn @user <reason>`, "warn a member"],
    [`${PREFIX}warnings @user`, "view member warnings"],
    [`${PREFIX}warns @user`, "view member warnings"],
    [`${PREFIX}unwarn @user <number>`, "remove a warning"],
    [`${PREFIX}clearwarns @user`, "clear all warnings"],
    [`${PREFIX}clearwarnings @user`, "clear all warnings"],

    // bans
    [`${PREFIX}ban @user <reason>`, "ban a member"],
    [`${PREFIX}hardban @user <reason>`, "permanently ban a member"],
    [`${PREFIX}softban @user <reason>`, "ban then immediately unban a member"],
    [`${PREFIX}tempban @user <time> <reason>`, "temporarily ban a member"],
    [`${PREFIX}unban <userID>`, "unban a member"],
    [`${PREFIX}banlist`, "view the server's banned members"],
    [`${PREFIX}bans`, "view the server's banned members"],

    // kicks
    [`${PREFIX}kick @user <reason>`, "kick a member"],

    // timeouts
    [`${PREFIX}timeout @user <time> <reason>`, "timeout a member"],
    [`${PREFIX}mute @user <time> <reason>`, "timeout a member"],
    [`${PREFIX}untimeout @user`, "remove a timeout"],
    [`${PREFIX}unmute @user`, "remove a timeout"],
    [`${PREFIX}muted`, "view members currently timed out"],
    [`${PREFIX}timeouts`, "view members currently timed out"],

    // nicknames
    [`${PREFIX}nick @user <nickname>`, "change a member's nickname"],
    [`${PREFIX}resetnick @user`, "reset a member's nickname"],

    // roles
    [`${PREFIX}role @user <role>`, "add a role to a member"],
    [`${PREFIX}addrole @user <role>`, "add a role to a member"],
    [`${PREFIX}remove-role @user <role>`, "remove a role from a member"],
    [`${PREFIX}removerole @user <role>`, "remove a role from a member"],

    // messages
    [`${PREFIX}purge <1-100>`, "delete messages"],
    [`${PREFIX}clear <1-100>`, "delete messages"],

    // blacklist
    [`${PREFIX}blacklist @user`, "blacklist a member"],
    [`${PREFIX}unblacklist @user`, "remove a member from the blacklist"]
  ],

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

  // NEW: jails category — kept separate from moderation / massModeration
  jails: [
    [`${PREFIX}jail @user <reason>`, "jail a member"],
    [`${PREFIX}unjail @user`, "release a member from jail"],
    [`${PREFIX}jailstatus @user`, "view a member's jail status"],
    [`${PREFIX}jails`, "view all currently jailed members"],
    [`${PREFIX}setjailrole <role>`, "set the role used for jailing members"],
    [`${PREFIX}setjailchannel <channel>`, "set the channel jailed members can talk in"]
  ],

  // NEW: channels category — server-wide channel controls
  // (kept separate from "ticket" lock/unlock, which stays modmail-only)
  channels: [
    [`${PREFIX}lockdown`, "lock the current channel (block messages, reactions, threads)"],
    [`${PREFIX}unlockdown`, "remove lockdown from the current channel"],
    [`${PREFIX}channelinfo`, "view info about the current channel"],
    [`${PREFIX}cinfo`, "view info about the current channel"]
  ],

  utilities: [
    [`${PREFIX}transcript`, "create a ticket transcript"],
    [`${PREFIX}remind <time>`, "set a ticket reminder"],
    [`${PREFIX}slowmode <time>`, "set ticket slowmode"],
    [`${PREFIX}slowmode off`, "disable slowmode"],
    [`${PREFIX}stats`, "view ModMail statistics"],
    [`${PREFIX}staffstats`, "view staff statistics"]
  ]

};

module.exports = commands;